import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFile(path.join(root, p), "utf8");
const readJson = async (p) => JSON.parse(await read(p));

test("live-output.json holds a real capture with all pipeline steps", async () => {
  const live = await readJson("examples/live-output.json");
  assert.ok(!Number.isNaN(Date.parse(live.capturedAt)));
  assert.equal(live.baseUrl, "https://plucklive.com");
  assert.match(live.sourceUrl, /^https:\/\//);
  const expected = [
    "urlMarkdown",
    "shopifyExtract",
    "storeTechStack",
    "seoAudit",
    "croAudit",
    "hostPack",
    "hookBatch",
    "tiktokScript",
  ];
  for (const step of expected) assert.ok(live.steps[step], `missing step ${step}`);
  assert.equal(typeof live.summary.seoGeoScore, "number");
  assert.equal(typeof live.summary.croScore, "number");
  assert.ok(live.steps.hookBatch.ranked.length >= 3);
});

test("urlMarkdown capture looks like a real page extraction", async () => {
  const { steps } = await readJson("examples/live-output.json");
  const page = steps.urlMarkdown;
  assert.match(page.url, /^https:\/\//);
  assert.ok(page.title.length > 5);
  assert.ok(Array.isArray(page.headings) && page.headings.length > 0);
  assert.ok(page.markdown.length > 200);
});

test("x402 challenge fixture is a v2 Base USDC 402 for the expected price", async () => {
  const ch = await readJson("examples/x402-challenge.json");
  assert.equal(ch.httpStatus, 402);
  assert.equal(ch.accepts[0].network, "eip155:8453");
  assert.equal(ch.accepts[0].scheme, "exact");
  assert.equal(ch.accepts[0].amount, "2000"); // $0.002 in USDC micro-units
  assert.match(ch.accepts[0].asset, /^0x[0-9a-fA-F]{40}$/);
  assert.match(ch.accepts[0].payTo, /^0x[0-9a-fA-F]{40}$/);
  assert.match(ch.wwwAuthenticate, /method="tempo"/);
});

test("MCP tools fixture exposes the documented tool set", async () => {
  const mcp = await readJson("examples/mcp-tools-list.json");
  assert.equal(mcp.server.name, "pluck-mcp");
  assert.equal(mcp.protocolVersion, "2025-06-18");
  assert.equal(mcp.tools.length, 16);
  const names = mcp.tools.map((t) => t.name);
  for (const name of ["extract_url_markdown", "score_tiktok_hook", "list_live_drops", "extract_shopify_product"]) {
    assert.ok(names.includes(name), `missing tool ${name}`);
  }
  for (const tool of mcp.tools) {
    assert.equal(tool.inputSchema.type, "object");
  }

  // The metered response is documented with a real capture, not prose.
  const limited = await readJson("examples/mcp-preview-limit.json");
  assert.equal(limited.httpStatus, 200);
  assert.match(limited.response.error, /Free MCP preview limit/);
  assert.match(limited.response.unlockInstantProPass, /^https:\/\//);
});

test("README carries the required links, install command and bounty note", async () => {
  const readme = await read("README.md");
  assert.ok(readme.includes("https://plucklive.com"));
  assert.ok(readme.includes("https://plucklive.com/agents"));
  assert.ok(readme.includes("claude mcp add --transport http pluck https://plucklive.com/api/mcp"));
  assert.ok(readme.includes("Built as an open-source example for a Pluck Taskmarket bounty."));
  assert.ok(readme.includes("examples/live-output.json"));
});

test("no secrets are committed", async () => {
  const files = [
    "src/pluck.mjs",
    "src/demo.mjs",
    "src/mcp-probe.mjs",
    "src/preview-pipeline.mjs",
    "src/x402-probe.mjs",
    ".mcp.json",
    ".cursor/mcp.json",
  ];
  for (const file of files) {
    const body = await read(file);
    assert.ok(!/(sk-[A-Za-z0-9]{16,}|[0-9a-f]{64}|PRIVATE KEY)/.test(body), `possible secret in ${file}`);
  }
});
