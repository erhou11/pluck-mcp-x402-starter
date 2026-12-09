# Pluck MCP + x402 Agent Starter

A clean, zero-dependency starter kit for building **ecommerce / TikTok Shop agents on
[Pluck](https://plucklive.com)** — either through the hosted **MCP server** at
`https://plucklive.com/api/mcp`, or through Pluck's HTTP APIs: free page/product preview
endpoints and pay-per-call **x402 v2 (Base USDC)** endpoints.

Everything here runs with **Node 18+ and no `npm install`**: no SDK, no API key, no wallet
needed for the demo.

> Built as an open-source example for a Pluck Taskmarket bounty.

- Pluck: https://plucklive.com
- Agent & x402 developer hub: https://plucklive.com/agents

## What is verified here (2026-12-09)

All three paths below were run live against `https://plucklive.com` while writing this repo:

| Path | What it does | Cost |
| --- | --- | --- |
| MCP (Streamable HTTP) | `initialize` → `tools/list` (16 tools) → `tools/call` | no key; some tools are preview-metered (see below) |
| `/api/v1/*` preview | The deterministic extractors/audits, same logic as the paid routes | free |
| `/api/x402/*` | Returns a real **HTTP 402** challenge with Base USDC terms | $0.002–$0.05 USDC per call, paid only if you choose to |

The captured JSON in [`examples/`](examples) is verbatim plucklive.com output from that run:
`src/preview-pipeline.mjs` writes `live-output.json` directly, and the MCP / 402 captures
come from the same probe calls (`src/mcp-probe.mjs`, `src/x402-probe.mjs`).

## Quick start

```bash
git clone https://github.com/erhou11/pluck-mcp-x402-starter.git
cd pluck-mcp-x402-starter
node src/demo.mjs
```

Real output (captured 2026-12-09):

```text
mcp      pluck-mcp v1.2.0 · 16 tools · initialize+tools/list OK
v1       GET /api/v1/url-markdown -> HTTP 200 · "Pluck for Skincare & Serums | Interactive AI TikTok Shop Host" · 3 headings
x402     GET /api/x402/url-markdown -> HTTP 402 · 0.002 USDC on eip155:8453 -> 0xF6e3166Bf52751813215A0e2BF2f96B6f7DdC228
```

## 1. Use the hosted MCP server

One line in **Claude Code**:

```bash
claude mcp add --transport http pluck https://plucklive.com/api/mcp
```

Claude Desktop / Cursor / any MCP client that reads a JSON config:

```json
{
  "mcpServers": {
    "pluck": {
      "url": "https://plucklive.com/api/mcp"
    }
  }
}
```

This repo already ships [`.mcp.json`](.mcp.json) (project-scoped Claude Code config) and
[`.cursor/mcp.json`](.cursor/mcp.json) (Cursor). The server is advertised as **stateless and
unauthenticated** in
[`/.well-known/mcp.json`](https://plucklive.com/.well-known/mcp.json), so no handshake state
or secret is required.

### Tools exposed by the server

| Tool | Returns |
| --- | --- |
| `extract_url_markdown` | Clean Markdown, title, headings, price, JSON-LD types from any public URL |
| `extract_shopify_product` | Structured title, brand, price, variants, stock, images, facts |
| `detect_store_tech_stack` | Shopify/Woo/Webflow, payment rails, TikTok/Meta pixels, apps |
| `audit_seo_geo_meta` | Technical SEO + AI/GEO readiness score (0–100), JSON-LD, robots, llms.txt |
| `audit_product_url` | TikTok Shop CRO audit, missing trust signals, checkout blockers, new hooks |
| `score_tiktok_hook` | 3-second hook score (0–3) and verdict via Google Jev |
| `generate_tiktok_script` | 3 hooks + timed 30-second shot-by-shot script |
| `generate_objection_replies` | 5 buyer-objection replies (EN + FR) + camera cue |
| `classify_buyer_intent` | Buying intent + urgency for a shopper comment/DM |
| `check_tiktok_compliance` | TikTok Shop policy screener (medical, before/after, claims) |
| `verify_email` | RFC syntax, live DNS MX, disposable/role checks, provider |
| `inspect_domain_intel` | DNS A/MX/NS, SPF/DMARC, DNS provider, HTTPS headers |
| `inspect_github_repo` | Stars, forks, license, topics, latest release, README excerpt |
| `extract_reddit_thread` | Public thread post + top 15 comments as JSON |
| `list_live_drops` | Active Pluck AI shopping drops |
| `ask_product_host` | Ask a live Pluck AI host a question grounded in product facts |

### Free-preview limits (measured)

The MCP server needs no key, but it is not unlimited: while batch-testing the 16 tools on
2026-12-09, several calls (e.g. `classify_buyer_intent`) answered **HTTP 200 with this JSON
inside the tool result** instead of data:

```json
{
  "error": "Free MCP preview limit (5 tool calls/day) reached.",
  "unlockInstantProPass": "https://plucklive.com/api/billing/instant?plan=pass",
  "proPassOffer": "$5 one-time (zero subscription) unlocks unlimited x-pluck-key access to all 16 MCP & API tools + clean 9:16 TikTok video export.",
  "payPerCallX402AndMpp": "https://plucklive.com/agents",
  "pricingPage": "https://plucklive.com/pricing"
}
```

Other tools kept answering in the same run, so treat the free MCP as best-effort and check
for an `error` field in the tool result. For volume, use the free `/api/v1/*` endpoints
below (they answered every call during testing) or an `x-pluck-key`. Captured verbatim in
[`examples/mcp-preview-limit.json`](examples/mcp-preview-limit.json).

Inspect the tools yourself:

```bash
node src/mcp-probe.mjs                                              # full tools/list
node src/mcp-probe.mjs --call list_live_drops                       # live drops
node src/mcp-probe.mjs --call extract_url_markdown '{"url":"https://plucklive.com/for/coffee"}'
```

## 2. Free preview pipeline (`/api/v1/*`)

Run any public product/store URL through eight endpoints and get one grounded TikTok Shop
pack: extraction, tech stack, SEO/GEO audit, CRO audit, host spec, ranked hooks and a 30-second
script.

```bash
node src/preview-pipeline.mjs https://plucklive.com/for/skincare --save examples/live-output.json
```

```text
ok   url-markdown (HTTP 200)
ok   shopify-extract (HTTP 200)
ok   store-tech-stack (HTTP 200)
ok   seo-meta-audit (HTTP 200)
ok   competitor-audit (HTTP 200)
ok   product-pack (HTTP 200)
ok   score-hooks-batch (HTTP 200)
ok   tiktok-script (HTTP 200)
{
  "title": "Pluck for Skincare & Serums | Interactive AI TikTok Shop Host",
  "priceUsd": 29,
  "seoGeoScore": 86,
  "croScore": 45,
  "winningHook": "I tested Pluck for Skincare & Serums | Interactive AI TikTok Shop Host for 30 days — here is the honest result",
  "winningHookScore": 1.56
}
```

The `/api/v1/*` twins of the paid routes are what make a zero-cost workflow possible. Verified
on 2026-12-09 (HTTP 200 unless noted):

`url-markdown` · `shopify-extract` · `store-tech-stack` · `seo-meta-audit` ·
`competitor-audit` · `product-pack` · `tiktok-script` · `objection-replies` ·
`score-hook` · `score-hooks-batch` · `tiktok-compliance` · `email-verify` ·
`domain-intel` · `github-repo` · `reddit-thread`

Two honest caveats from that run: `/api/v1/classify-intent` answered **HTTP 500**
(Internal Server Error) for every payload tried, and the metered MCP tool
`classify_buyer_intent` returned the preview-limit message above. The other 15 preview
routes were healthy.

They are preview routes: expect rate limits, and use the documented paid route
(`/api/x402/*`) or an `x-pluck-key` for production traffic.

## 3. Paid x402 v2 endpoints (Base USDC)

Every paid route under `/api/x402/*` answers **HTTP 402** with the payment terms in the
`payment-required` header (base64 JSON) and, for Tempo, in `www-authenticate`. Read the
challenge without paying a cent:

```bash
node src/x402-probe.mjs
```

```json
{
  "endpoint": "/api/x402/url-markdown?url=https%3A%2F%2Fplucklive.com%2Ffor%2Fskincare",
  "httpStatus": 402,
  "priceUsd": 0.002,
  "network": "eip155:8453",
  "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "payTo": "0xF6e3166Bf52751813215A0e2BF2f96B6f7DdC228",
  "scheme": "exact",
  "maxTimeoutSeconds": 300,
  "x402Version": 2
}
```

The full 16-route price list is in
[`/.well-known/x402.json`](https://plucklive.com/.well-known/x402.json) — from `$0.002`
(`url-markdown`, `email-verify`, `domain-intel`) to `$0.05` (`product-pack`).
Real captured challenge: [`examples/x402-challenge.json`](examples/x402-challenge.json).

To settle a call you have two options:

1. **x402 v2 client** — replay the request with a signed `X-PAYMENT` header produced by any
   x402 client for `scheme: exact` on `eip155:8453` with the USDC asset above.
2. **`x-pluck-key`** — a Pluck Pro key sent as the `x-pluck-key` header unlocks all 16
   routes and the MCP server (one-time $5, no subscription, https://plucklive.com/agents).

Set `PLUCK_KEY` in your environment if you own one; `src/pluck.mjs` adds the header
automatically and never stores it in the repo.

## Real sample JSON (2026-12-09)

`examples/live-output.json` is the complete, unedited pipeline capture. Two excerpts:

`shopify-extract` (the paid twin costs $0.005):

```json
{
  "sourceUrl": "https://plucklive.com/for/skincare",
  "title": "Pluck for Skincare & Serums | Interactive AI TikTok Shop Host",
  "brand": "Plucklive",
  "priceUsd": 29,
  "currency": "USD",
  "variants": [{ "id": "v-default", "label": "Standard", "priceCents": 2900, "inStock": true }],
  "facts": [
    "24/7 AI video hosts that answer skincare ingredient questions live.",
    "Paste any Shopify or TikTok Shop URL to launch a grounded AI voice host and export 9:16 TikTok MP4 videos."
  ]
}
```

`score-hooks-batch` (ranks candidate hooks with Google Jev `gemini-decision-1`):

```json
{
  "productTitle": "Pluck for Skincare & Serums | Interactive AI TikTok Shop Host",
  "totalScored": 3,
  "winner": {
    "index": 1,
    "hook": "I tested Pluck for Skincare & Serums | Interactive AI TikTok Shop Host for 30 days — here is the honest result",
    "score": 1.56,
    "verdict": "strong"
  },
  "engine": "gemini-decision-1",
  "latencyMs": 290
}
```

And the MCP side, [`examples/mcp-tools-list.json`](examples/mcp-tools-list.json):

```json
{
  "server": { "name": "pluck-mcp", "version": "1.2.0" },
  "protocolVersion": "2025-06-18",
  "tools": [ "…16 tools…" ]
}
```

## Project layout

```text
pluck-mcp-x402-starter/
├── .mcp.json                 # Claude Code project MCP config
├── .cursor/mcp.json          # Cursor MCP config
├── .env.example              # optional overrides, no secret required
├── src/
│   ├── pluck.mjs             # zero-dependency client: v1(), mcp(), mcpTool(), x402Challenge()
│   ├── demo.mjs              # the 3-line live check (node src/demo.mjs)
│   ├── preview-pipeline.mjs  # 8-step free workflow -> examples/live-output.json
│   ├── mcp-probe.mjs         # initialize / tools/list / tools/call
│   └── x402-probe.mjs        # decode a 402 challenge without paying
├── examples/
│   ├── live-output.json      # full pipeline capture, 2026-12-09
│   ├── mcp-tools-list.json   # live tools/list, 2026-12-09
│   ├── mcp-preview-limit.json# metered-tool response, 2026-12-09
│   └── x402-challenge.json   # live 402 challenge, 2026-12-09
└── test/
    ├── offline.test.mjs      # fixture + README checks (no network)
    └── live.test.mjs         # live smoke tests (opt-in)
```

## Tests

```bash
node --test test/offline.test.mjs   # or: npm test        — no network
PLUCK_LIVE=1 node --test test/live.test.mjs               # hits plucklive.com
```

The offline suite checks the captured fixtures (402 terms, 16 tools, every pipeline step,
the preview-limit shape), that the README keeps the required links and install command, and
that no secret-looking string is committed. The live suite re-runs the MCP handshake, one free preview call and one
402 probe.

## Notes

- Node 18+ only; no dependencies, no build step.
- Prices, tool names and `/api/v1/*` availability are as observed on **2026-12-09**; Pluck's
  [`/agents`](https://plucklive.com/agents) page, [`openapi.json`](https://plucklive.com/openapi.json)
  and [`llms.txt`](https://plucklive.com/llms.txt) are the source of truth.
- MIT licensed — see [LICENSE](LICENSE).
