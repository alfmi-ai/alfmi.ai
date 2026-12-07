import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const html = fs.readFileSync(new URL("../public/aurora.html", import.meta.url), "utf8");
const main = fs.readFileSync(new URL("../public/main.js", import.meta.url), "utf8");
const serviceWorker = fs.readFileSync(
  new URL("../public/service-worker.js", import.meta.url),
  "utf8"
);

test("Image Design navigation is not hardcoded hidden in the HTML", () => {
  const treeButton = html.match(/<li[^>]*><button id="navUploaderBtn"[^>]*>/)?.[0];
  const collapsedButton = html.match(/<button id="navUploaderIcon"[^>]*>/)?.[0];

  assert.ok(treeButton);
  assert.ok(collapsedButton);
  assert.doesNotMatch(treeButton, /\bhidden\b/);
  assert.doesNotMatch(collapsedButton, /\bhidden\b/);
});

test("Image Design navigation stays visible independently of the image feature flag", () => {
  assert.match(main, /Image Design is a primary workspace destination/);
  assert.match(main, /el\.hidden = false/);
  assert.doesNotMatch(main, /el\.hidden = !imagesEnabled2026/);
});

test("Image Design creation controls remain protected by the image feature flag", () => {
  assert.match(main, /const imagesEnabled = featureFlagConfig\.imagesEnabled2026/);
  assert.match(main, /el\.hidden = !imagesEnabled/);
});

test("Image Design can open when accounts are unavailable or all users are allowed", () => {
  assert.match(
    main,
    /const accountRequired = accountsEnabled && !featureFlagConfig\.designTabForAllPlans;/
  );
  assert.match(main, /if\(accountRequired && !accountInfo\)/);
});

test("the browser cannot reuse frontend assets from before the Image Design fix", () => {
  const release = "image-provider-selection-v4";
  assert.match(html, new RegExp(`/main\\.js\\?v=${release}`));
  assert.match(html, new RegExp(`/service-worker\\.js\\?v=${release}`));
  assert.match(serviceWorker, /const CACHE_NAME = 'alfe-cache-v4'/);
  assert.match(serviceWorker, new RegExp(`/main\\.js\\?v=${release}`));
});
