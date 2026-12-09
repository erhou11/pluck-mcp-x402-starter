import test from "node:test";
import assert from "node:assert/strict";
import { mcp, v1, x402Challenge } from "../src/pluck.mjs";

const live = process.env.PLUCK_LIVE === "1" ? test : test.skip;

live("MCP initialize + tools/list against plucklive.com", async () => {
  const init = await mcp("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "pluck-mcp-x402-starter", version: "1.0.0" },
  });
  assert.equal(init.result.serverInfo.name, "pluck-mcp");
  const tools = await mcp("tools/list");
  assert.equal(tools.result.tools.length, 16);
});

live("free /api/v1/url-markdown returns a page extraction", async () => {
  const res = await v1("url-markdown", { query: { url: "https://plucklive.com/agents" } });
  assert.equal(res.status, 200);
  assert.match(res.json.title, /Pluck/);
});

live("paid /api/x402 endpoint answers 402 with Base USDC terms", async () => {
  const ch = await x402Challenge(
    "/api/x402/url-markdown?url=https%3A%2F%2Fplucklive.com%2Ffor%2Fskincare",
  );
  assert.equal(ch.status, 402);
  assert.equal(ch.accepts[0].network, "eip155:8453");
});
