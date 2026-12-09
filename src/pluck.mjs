/**
 * Zero-dependency client for the Pluck agent APIs.
 *
 *   PLUCK_BASE_URL  override the host (default https://plucklive.com)
 *   PLUCK_KEY       optional x-pluck-key (a paid Pluck Pro key). Never needed
 *                   for the free /api/v1/* preview endpoints; only used here
 *                   if you already have one. No key is stored in this repo.
 *
 * Node 18+ (global fetch).
 */

export const PLUCK_BASE = (process.env.PLUCK_BASE_URL || "https://plucklive.com").replace(/\/+$/, "");

function authHeaders() {
  const key = process.env.PLUCK_KEY;
  return key ? { "x-pluck-key": key } : {};
}

/**
 * Low-level JSON request. Returns { status, headers, body, json }.
 * A 402 is not an error here: the x402 probing code needs to read it.
 */
export async function request(path, { method = "GET", body, headers = {}, timeoutMs = 60000 } = {}) {
  const url = path.startsWith("http") ? path : `${PLUCK_BASE}${path}`;
  const init = {
    method,
    headers: {
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...authHeaders(),
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  };
  if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);

  const res = await fetch(url, init);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { status: res.status, headers: res.headers, body: text, json, url };
}

/** Free preview endpoint: GET /api/v1/<name>?... or POST /api/v1/<name>. */
export function v1(name, { query, body } = {}) {
  const qs = query ? `?${new URLSearchParams(query)}` : "";
  return request(`/api/v1/${name}${qs}`, { method: body ? "POST" : "GET", body });
}

/**
 * JSON-RPC call against the hosted Streamable HTTP MCP server
 * (https://plucklive.com/api/mcp). It is stateless: no handshake state is kept
 * between calls, so initialize / tools/list / tools/call can be sent directly.
 */
let mcpId = 0;
export async function mcp(method, params = {}) {
  const res = await request("/api/mcp", {
    method: "POST",
    body: { jsonrpc: "2.0", id: ++mcpId, method, params },
    headers: { Accept: "application/json, text/event-stream" },
  });

  // Streamable HTTP may answer either as JSON or as a one-shot SSE stream.
  let payload = res.json;
  if (!payload && res.body.startsWith("event:") || (res.headers.get("content-type") || "").includes("text/event-stream")) {
    const dataLine = res.body.split("\n").find((line) => line.startsWith("data:"));
    if (dataLine) payload = JSON.parse(dataLine.slice(5).trim());
  }
  if (payload && payload.error) {
    const err = new Error(`MCP error ${payload.error.code}: ${payload.error.message}`);
    err.rpc = payload.error;
    throw err;
  }
  return { status: res.status, headers: res.headers, rpc: payload, result: payload?.result };
}

/** Call one MCP tool and return its parsed JSON text content. */
export async function mcpTool(name, args = {}) {
  const { result } = await mcp("tools/call", { name, arguments: args });
  const text = result?.content?.find((c) => c.type === "text")?.text;
  if (text === undefined) return result;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Decode the x402 v2 challenge of a paid endpoint without paying it.
 * Returns the HTTP status plus the parsed `payment-required` header, if any.
 */
export async function x402Challenge(path, { method = "GET", body } = {}) {
  const res = await request(path, { method, body });
  const encoded = res.headers.get("payment-required");
  let challenge;
  if (encoded) {
    try {
      challenge = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
    } catch {
      challenge = undefined;
    }
  }
  return {
    status: res.status,
    url: res.url,
    accepts: challenge?.accepts ?? [],
    challenge: challenge ?? res.json,
    wwwAuthenticate: res.headers.get("www-authenticate"),
  };
}
