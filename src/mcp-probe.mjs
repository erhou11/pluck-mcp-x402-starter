#!/usr/bin/env node
/**
 * Inspect the hosted Pluck MCP server over Streamable HTTP.
 *
 *   node src/mcp-probe.mjs                     # initialize + tools/list
 *   node src/mcp-probe.mjs --call list_live_drops
 *   node src/mcp-probe.mjs --call extract_url_markdown '{"url":"https://plucklive.com/for/coffee"}'
 *
 * The server is advertised as stateless and unauthenticated
 * (https://plucklive.com/.well-known/mcp.json), so each JSON-RPC request is a
 * single POST. Run `claude mcp add --transport http pluck https://plucklive.com/api/mcp`
 * to use the same server from Claude Code.
 */
import { mcp } from "./pluck.mjs";

const args = process.argv.slice(2);
const callIdx = args.indexOf("--call");

const init = await mcp("initialize", {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "pluck-mcp-x402-starter", version: "1.0.0" },
});
const list = await mcp("tools/list");
const tools = list.result?.tools ?? [];

if (callIdx === -1) {
  console.log(JSON.stringify({ server: init.result?.serverInfo, tools }, null, 2));
  process.exit(0);
}

const name = args[callIdx + 1];
let toolArgs = {};
if (args[callIdx + 2]) toolArgs = JSON.parse(args[callIdx + 2]);

const { result } = await mcp("tools/call", { name, arguments: toolArgs });
const text = result?.content?.find((c) => c.type === "text")?.text;
let parsed = text;
try {
  parsed = JSON.parse(text);
} catch {
  /* keep raw text */
}
console.log(JSON.stringify({ tool: name, arguments: toolArgs, result: parsed }, null, 2));
