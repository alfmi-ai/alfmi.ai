import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const main = fs.readFileSync(new URL("../public/main.js", import.meta.url), "utf8");
const payloadBuilderSource = main.match(
  /function buildDesignImagePayload\([\s\S]*?\n}/
)?.[0];

assert.ok(payloadBuilderSource, "Design image payload builder should be present");

const context = {};
vm.runInNewContext(payloadBuilderSource, context);
const buildDesignImagePayload = context.buildDesignImagePayload;

test("Design image payloads preserve the configured OpenRouter provider and model", () => {
  const payload = buildDesignImagePayload(
    "Draw a lighthouse",
    "design-tab",
    "openrouter",
    "google/gemini-2.5-flash-image",
    "session-1",
    "design"
  );

  assert.deepEqual({ ...payload }, {
    prompt: "Draw a lighthouse",
    tabId: "design-tab",
    provider: "openrouter",
    model: "google/gemini-2.5-flash-image",
    sessionId: "session-1"
  });
});

test("Design image payloads retain the GPT Image fallback for OpenAI", () => {
  const payload = buildDesignImagePayload(
    "Draw a lighthouse",
    "design-tab",
    "openai",
    "google/gemini-2.5-flash-image",
    "session-1",
    "design"
  );

  assert.equal(payload.provider, "openai");
  assert.equal(payload.model, "gptimage1");
});

test("both Design image action hooks use the provider-aware payload builder", () => {
  assert.equal(
    main.match(/buildDesignImagePayload\(/g)?.length,
    3,
    "the builder declaration and both hook calls should be present"
  );
  assert.doesNotMatch(main, /payload\.provider\s*=\s*['"]openai['"]/);
});
