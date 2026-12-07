import assert from "node:assert/strict";
import test from "node:test";

import { getOpenRouterImageConfig } from "../src/imageProviderConfig.js";

test("image-specific OpenRouter credentials take priority over chat credentials", () => {
  assert.deepEqual(getOpenRouterImageConfig({
    OPENROUTER_API_KEY: "internal-chat-key",
    OPENROUTER_IMAGE_API_KEY: "public-image-key",
    OPENROUTER_BASE_URL: "http://internal-chat/v1",
    OPENROUTER_IMAGE_BASE_URL: "https://openrouter.ai/api/v1"
  }), {
    apiKey: "public-image-key",
    baseURL: "https://openrouter.ai/api/v1"
  });
});

test("legacy OpenRouter image configuration remains supported", () => {
  assert.deepEqual(getOpenRouterImageConfig({
    OPENROUTER_API_KEY: "shared-key",
    OPENROUTER_BASE_URL: "https://openrouter.example/v1"
  }), {
    apiKey: "shared-key",
    baseURL: "https://openrouter.example/v1"
  });
});

test("public OpenRouter is the default image endpoint", () => {
  assert.deepEqual(getOpenRouterImageConfig({}), {
    apiKey: "",
    baseURL: "https://openrouter.ai/api/v1"
  });
});
