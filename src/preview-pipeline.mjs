#!/usr/bin/env node
/**
 * Free preview pipeline: any product/store URL -> grounded TikTok Shop pack.
 *
 *   node src/preview-pipeline.mjs https://plucklive.com/for/skincare
 *   node src/preview-pipeline.mjs <url> --save examples/live-output.json
 *
 * Every call in this pipeline goes to the free /api/v1/* preview endpoints.
 * No key, no wallet, no payment.
 */
import { writeFile } from "node:fs/promises";
import { v1 } from "./pluck.mjs";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--")) || "https://plucklive.com/for/skincare";
const saveIdx = args.indexOf("--save");
const savePath = saveIdx !== -1 ? args[saveIdx + 1] : null;

const step = async (label, name, options) => {
  const res = await v1(name, options);
  const ok = res.status === 200 && res.json !== undefined;
  process.stderr.write(`${ok ? "ok  " : "FAIL"} ${label} (HTTP ${res.status})\n`);
  if (!ok) throw new Error(`${label} failed: HTTP ${res.status} ${res.body.slice(0, 300)}`);
  return res.json;
};

const result = {
  capturedAt: new Date().toISOString(),
  baseUrl: "https://plucklive.com",
  sourceUrl: url,
  steps: {},
};

result.steps.urlMarkdown = await step("url-markdown", "url-markdown", { query: { url } });
result.steps.shopifyExtract = await step("shopify-extract", "shopify-extract", { query: { url } });
result.steps.storeTechStack = await step("store-tech-stack", "store-tech-stack", { query: { url } });
result.steps.seoAudit = await step("seo-meta-audit", "seo-meta-audit", { query: { url } });
result.steps.croAudit = await step("competitor-audit", "competitor-audit", { query: { url } });
result.steps.hostPack = await step("product-pack", "product-pack", { query: { url } });

const title = result.steps.shopifyExtract?.title || result.steps.urlMarkdown?.title || "product";
result.steps.hookBatch = await step("score-hooks-batch", "score-hooks-batch", {
  body: {
    productTitle: title,
    hooks: [
      `Stop scrolling: ${title} is not what you think`,
      `I tested ${title} for 30 days — here is the honest result`,
      `POV: you finally found ${title} that works`,
    ],
  },
});
result.steps.tiktokScript = await step("tiktok-script", "tiktok-script", {
  query: { product: title, audience: "TikTok Shop buyers" },
});

const summary = {
  title: result.steps.shopifyExtract?.title,
  priceUsd: result.steps.shopifyExtract?.priceUsd,
  seoGeoScore: result.steps.seoAudit?.seoGeoScore,
  croScore: result.steps.croAudit?.croScore,
  winningHook: result.steps.hookBatch?.winner?.hook,
  winningHookScore: result.steps.hookBatch?.winner?.score,
};
result.summary = summary;

if (savePath) {
  await writeFile(savePath, `${JSON.stringify(result, null, 2)}\n`);
  process.stderr.write(`saved ${savePath}\n`);
}

console.log(JSON.stringify(summary, null, 2));
