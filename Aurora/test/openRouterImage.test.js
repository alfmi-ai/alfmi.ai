import assert from "node:assert/strict";
import test from "node:test";

import { extractOpenRouterImage, openRouterImageRequest } from "../src/openRouterImage.js";

test("openRouterImageRequest requests image output with the matching aspect ratio", () => {
  assert.deepEqual(openRouterImageRequest({
    model: "google/gemini-2.5-flash-image",
    prompt: "Draw a lighthouse",
    size: "1792x1024"
  }), {
    model: "google/gemini-2.5-flash-image",
    messages: [{ role: "user", content: "Draw a lighthouse" }],
    modalities: ["image", "text"],
    image_config: { aspect_ratio: "16:9" }
  });
});

test("extractOpenRouterImage extracts base64 data URLs", () => {
  const result = extractOpenRouterImage({
    choices: [{ message: { images: [{ image_url: { url: "data:image/png;base64,aGVsbG8=" } }] } }]
  });
  assert.deepEqual(result, { url: null, b64: "aGVsbG8=" });
});

test("extractOpenRouterImage extracts remote URLs and handles empty responses", () => {
  assert.deepEqual(extractOpenRouterImage({
    choices: [{ message: { images: [{ image_url: { url: "https://example.com/image.png" } }] } }]
  }), { url: "https://example.com/image.png", b64: null });
  assert.deepEqual(extractOpenRouterImage({ choices: [] }), { url: null, b64: null });
});
