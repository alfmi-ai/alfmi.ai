#!/usr/bin/env node
/**
 * test-kat.js — smoke test for the local KAT Coder (llama-server) endpoint.
 *
 * Usage:
 *   KAT_API_KEY=sk-kat-... node test-kat.js                 # HTTP  -> http://127.0.0.1:8081/v1
 *   KAT_API_KEY=sk-kat-... node test-kat.js --https         # HTTPS -> https://127.0.0.1:8443/v1
 *
 * Options:
 *   --http              Use the HTTP endpoint (default).
 *   --https             Use the local HTTPS endpoint (Caddy on 8443).
 *   --url <baseURL>     Explicit base URL; overrides --http/--https.
 *   --ca <path>         CA PEM for the self-signed cert (re-execs with NODE_EXTRA_CA_CERTS).
 *   --insecure          Disable TLS verification (local debugging only).
 *   --model <id>        Model id (default: kat-coder).
 *   -h, --help          Show help.
 *
 * Notes:
 *   - Everything here targets 127.0.0.1. No public IP is used.
 *   - Verified HTTPS to 127.0.0.1 only works if Caddy's cert includes
 *     127.0.0.1 in its SAN. Otherwise use --insecure.
 *   - KAT_API_KEY must already be in the process env; this script does not load .env.
 *   - TLS settings use env vars (not httpAgent) so they work with both
 *     node-fetch and undici/global-fetch SDK builds.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const DEFAULTS = {
  model: "kat-coder",
  httpBase: process.env.KAT_HTTP_BASE || "http://127.0.0.1:8082/v1",
  httpsBase: process.env.KAT_HTTPS_BASE || "https://127.0.0.1:8081/v1",
};

function usage() {
  console.log(`test-kat.js — KAT Coder smoke test (local only)

Usage:
  KAT_API_KEY=sk-kat-... node test-kat.js [options]

Options:
  --http              Use HTTP endpoint (default): ${DEFAULTS.httpBase}
  --https             Use local HTTPS endpoint:    ${DEFAULTS.httpsBase}
  --url <baseURL>     Explicit base URL (overrides --http/--https)
  --ca <path>         CA PEM for the self-signed HTTPS cert
  --insecure          Disable TLS verification (local debugging only)
  --model <id>        Model id (default: ${DEFAULTS.model})
  -h, --help          Show this help

Env:
  KAT_API_KEY         Required. Same key passed to llama-server --api-key.
  KAT_HTTP_BASE       Override default HTTP base URL.
  KAT_HTTPS_BASE      Override default HTTPS base URL.
  KAT_TLS_INSECURE    Set to 1/true/yes/on to disable TLS verification (same as --insecure).
  NODE_EXTRA_CA_CERTS Alternative to --ca; must be set before node starts.`);
}

function parseArgs(argv) {
  const args = {
    https: false,
    insecure: false,
    url: null,
    ca: null,
    model: DEFAULTS.model,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "--https":
        args.https = true;
        break;
      case "--http":
        args.https = false;
        break;
      case "--insecure":
        args.insecure = true;
        break;
      case "--url":
        args.url = argv[++i];
        if (!args.url) throw new Error("--url requires a value");
        break;
      case "--ca":
        args.ca = argv[++i];
        if (!args.ca) throw new Error("--ca requires a path");
        break;
      case "--model":
        args.model = argv[++i];
        if (!args.model) throw new Error("--model requires a value");
        break;
      case "-h":
      case "--help":
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${a}`);
    }
  }

  return args;
}

function resolveBaseURL(args) {
  if (args.url) return args.url;
  return args.https ? DEFAULTS.httpsBase : DEFAULTS.httpBase;
}

function stripFlagValue(argv, flag) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === flag) {
      i++; // skip the flag and its value
      continue;
    }
    out.push(argv[i]);
  }
  return out;
}

function printErrorChain(err, depth = 0) {
  if (!err || depth > 8) return;
  const indent = "  ".repeat(depth);
  const code = err.code ? `[${err.code}] ` : "";
  const message = err.message || String(err);
  console.error(`${indent}${code}${message}`);
  if (err.cause) printErrorChain(err.cause, depth + 1);
  if (Array.isArray(err.errors)) {
    for (const nested of err.errors) printErrorChain(nested, depth + 1);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);

  // KAT_TLS_INSECURE mirrors --insecure so one env var works here and in Aurora.
  if (
    !args.insecure &&
    /^(1|true|yes|on)$/i.test(String(process.env.KAT_TLS_INSECURE || "").trim())
  ) {
    args.insecure = true;
  }

  if (args.help) {
    usage();
    return;
  }

  // --insecure: env var is honored by Node TLS regardless of SDK transport.
  if (args.insecure) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  }

  // --ca: NODE_EXTRA_CA_CERTS is read at Node startup, so re-exec once with it set.
  if (args.ca && process.env.KAT_CA_REEXEC !== "1") {
    const caPath = path.resolve(args.ca);
    if (!fs.existsSync(caPath)) {
      throw new Error(`CA file not found: ${caPath}`);
    }
    const forwarded = stripFlagValue(argv, "--ca");
    const child = spawnSync(process.execPath, [__filename, ...forwarded], {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_EXTRA_CA_CERTS: caPath,
        KAT_CA_REEXEC: "1",
      },
    });
    process.exit(child.status ?? 1);
  }

  // Require openai only after the re-exec above, so the child picks up the CA env.
  const OpenAI = require("openai");

  const apiKey = process.env.KAT_API_KEY || "sk-kat-YOURKEYHERE";
  const baseURL = resolveBaseURL(args);

  console.log(`[config] baseURL = ${baseURL}`);
  console.log(`[config] model   = ${args.model}`);
  console.log(`[config] apiKey  = ${process.env.KAT_API_KEY ? "(set)" : "(unset)"}`);
  console.log(
    `[config] NODE_EXTRA_CA_CERTS = ${process.env.NODE_EXTRA_CA_CERTS ? "(set)" : "(unset)"}`
  );
  console.log(
    `[config] NODE_TLS_REJECT_UNAUTHORIZED = ${
      process.env.NODE_TLS_REJECT_UNAUTHORIZED || "(unset)"
    }`
  );

  if (
    args.https &&
    !args.ca &&
    !args.insecure &&
    !process.env.NODE_EXTRA_CA_CERTS
  ) {
    console.warn(
      "[warn] HTTPS without --ca, --insecure, or NODE_EXTRA_CA_CERTS: a self-signed cert will fail verification."
    );
  }

  const client = new OpenAI({ apiKey, baseURL });

  console.log("\n--- Non-streaming test ---");
  const res = await client.chat.completions.create({
    model: args.model,
    messages: [
      { role: "system", content: "You are a senior developer." },
      {
        role: "user",
        content:
          "Write a bash one-liner that finds the 5 largest files under /var recursively.",
      },
    ],
    max_tokens: 512,
    temperature: 0.2,
  });

  console.log(res.choices?.[0]?.message?.content ?? "(no content)");
  const usageInfo = res.usage || {};
  console.log(
    `\n[tokens] prompt=${usageInfo.prompt_tokens ?? "?"} completion=${
      usageInfo.completion_tokens ?? "?"
    }`
  );

  console.log("\n--- Streaming test ---");
  const stream = await client.chat.completions.create({
    model: args.model,
    messages: [{ role: "user", content: "Explain MoE models in 2 sentences." }],
    stream: true,
    max_tokens: 256,
  });

  let chars = 0;
  let reasoningChars = 0;
  const t0 = Date.now();

  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta || {};

    if (delta.reasoning_content) {
      reasoningChars += delta.reasoning_content.length;
    }

    const text = delta.content || "";
    process.stdout.write(text);
    chars += text.length;
  }

  const secs = (Date.now() - t0) / 1000;
  console.log(
    `\n[streamed ${chars} chars in ${secs.toFixed(1)}s]${
      reasoningChars ? ` (+${reasoningChars} chars of reasoning)` : ""
    }`
  );
}

main().catch((err) => {
  console.error("\nFAILED:", err.status ?? "", err.message || err);
  if (err.cause) {
    console.error("cause chain:");
    printErrorChain(err.cause, 1);
  }
  process.exit(1);
});
