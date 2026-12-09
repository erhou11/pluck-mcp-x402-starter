#!/usr/bin/env node
/**
 * Read Pluck's x402 v2 payment challenge without spending anything.
 *
 *   node src/x402-probe.mjs                       # url-markdown, $0.002
 *   node src/x402-probe.mjs /api/x402/product-pack?url=https%3A%2F%2Fplucklive.com%2Ffor%2Fskincare
 *
 * A paid endpoint answers HTTP 402 with the payment terms in two places:
 *   - header `payment-required`: base64 JSON (x402 v2 `accepts` array)
 *   - header `www-authenticate`: MPP `Payment` challenge for Tempo (OUSD/USDC.e)
 *
 * The probe prints both and stops there. To actually pay, hand the 402 to an
 * x402 v2 client (the payment goes to `payTo` on Base mainnet, eip155:8453,
 * asset 0x8335…2913 USDC) or send an `x-pluck-key` header from a Pluck Pro key.
 */
import { x402Challenge } from "./pluck.mjs";

const path =
  process.argv[2] ||
  "/api/x402/url-markdown?url=https%3A%2F%2Fplucklive.com%2Ffor%2Fskincare";

const challenge = await x402Challenge(path);
const accept = challenge.accepts[0] ?? {};

console.log(
  JSON.stringify(
    {
      endpoint: path,
      httpStatus: challenge.status,
      priceUsd: accept.amount ? Number(accept.amount) / 1e6 : null,
      network: accept.network ?? null,
      asset: accept.asset ?? null,
      payTo: accept.payTo ?? null,
      scheme: accept.scheme ?? null,
      maxTimeoutSeconds: accept.maxTimeoutSeconds ?? null,
      wwwAuthenticateMethods: challenge.wwwAuthenticate
        ? [...challenge.wwwAuthenticate.matchAll(/method="([^"]+)"/g)].map((m) => m[1])
        : [],
      x402Version: challenge.challenge?.x402Version ?? null,
    },
    null,
    2,
  ),
);
