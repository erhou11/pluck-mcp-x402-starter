#!/usr/bin/env node
/**
 * Three live checks against https://plucklive.com — no wallet, no API key.
 *
 *   node src/demo.mjs
 *
 * 1. MCP handshake     POST /api/mcp            -> server info + tools/list
 * 2. Free preview      GET  /api/v1/url-markdown -> real extractor output
 * 3. x402 challenge    GET  /api/x402/url-markdown -> HTTP 402 payment terms
 */
import { mcp, v1, x402Challenge } from "./pluck.mjs";

const TARGET = "https://plucklive.com/for/skincare";

const out = [];

// 1) MCP: initialize + tools/list
const init = await mcp("initialize", {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "pluck-mcp-x402-starter", version: "1.0.0" },
});
const tools = await mcp("tools/list");
const server = init.result?.serverInfo ?? {};
const toolNames = tools.result?.tools?.map((t) => t.name) ?? [];
out.push(
  `mcp      ${server.name} v${server.version} · ${toolNames.length} tools · initialize+tools/list OK`,
);

// 2) Free preview endpoint
const md = await v1("url-markdown", { query: { url: TARGET } });
const page = md.json ?? {};
out.push(
  `v1       GET /api/v1/url-markdown -> HTTP ${md.status} · "${page.title}" · ${page.headings?.length ?? 0} headings`,
);

// 3) x402 challenge (read the 402, pay nothing)
const challenge = await x402Challenge(`/api/x402/url-markdown?url=${encodeURIComponent(TARGET)}`);
const accept = challenge.accepts[0];
const priceUsd = accept ? Number(accept.amount) / 1e6 : NaN;
out.push(
  `x402     GET /api/x402/url-markdown -> HTTP ${challenge.status} · ${priceUsd} USDC on ${accept?.network} -> ${accept?.payTo}`,
);

console.log(out.join("\n"));
