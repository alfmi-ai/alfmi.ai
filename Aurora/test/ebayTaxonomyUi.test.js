import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const auroraHtml = fs.readFileSync(new URL("../public/aurora.html", import.meta.url), "utf8");
const utilitiesHtml = fs.readFileSync(new URL("../public/ebay_utilities.html", import.meta.url), "utf8");
const taxonomyHtml = fs.readFileSync(new URL("../public/ebay_taxonomy.html", import.meta.url), "utf8");
const policiesHtml = fs.readFileSync(new URL("../public/ebay_policies.html", import.meta.url), "utf8");
const listingsHtml = fs.readFileSync(new URL("../public/ebay_listings.html", import.meta.url), "utf8");
const serverSource = fs.readFileSync(new URL("../src/server.js", import.meta.url), "utf8");

test("Aurora sidebar links to the eBay utilities page", () => {
  assert.match(auroraHtml, /href="\/ebay\/utilities">eBay Utilities<\/a>/);
});

test("eBay utilities links to taxonomy and inventory location tools", () => {
  assert.match(utilitiesHtml, /href="\/ebay\/listings"/);
  assert.match(utilitiesHtml, /href="\/ebay\/taxonomy"/);
  assert.match(utilitiesHtml, /href="\/ebay\/locations"/);
  assert.match(utilitiesHtml, /href="\/ebay\/policies"/);
});

test("listing titles page loads all offers and saves the JSON response", () => {
  assert.match(listingsHtml, /fetch\('\/api\/ebay\/listings'/);
  assert.match(listingsHtml, /JSON\.stringify\(currentData, null, 2\)/);
  assert.match(listingsHtml, /id="save"[^>]*hidden/);
  assert.match(listingsHtml, /ebay-listings-\$\{new Date\(\)\.toISOString\(\)\.slice\(0, 10\)\}\.json/);
  assert.match(serverSource, /app\.get\("\/api\/ebay\/listings"/);
  assert.match(serverSource, /app\.get\("\/ebay\/listings"/);
});

test("eBay utilities can update the OAuth token on disk and at runtime", () => {
  assert.match(utilitiesHtml, /id="ebayOauthToken"/);
  assert.match(utilitiesHtml, /fetch\('\/api\/ebay\/oauth-token'/);
  assert.match(serverSource, /app\.post\("\/api\/ebay\/oauth-token"/);
  assert.match(serverSource, /updateEnvVariable\(envPath, "EBAY_OAUTH_TOKEN", token\)/);
  assert.match(serverSource, /process\.env\.EBAY_OAUTH_TOKEN = token/);
});

test("business policies page lists and creates each Sell Account policy type", () => {
  assert.match(policiesHtml, /fulfillmentPolicies/);
  assert.match(policiesHtml, /paymentPolicies/);
  assert.match(policiesHtml, /returnPolicies/);
  assert.match(policiesHtml, /fetch\(`\/api\/ebay\/policies\/\$\{type\}`/);
  assert.match(policiesHtml, /method: 'POST'/);
  assert.match(serverSource, /app\.get\("\/ebay\/policies"/);
});

test("the short eBay URL redirects directly to eBay utilities", () => {
  assert.match(serverSource, /app\.get\("\/ebay"[\s\S]*?res\.redirect\(302, "\/ebay\/utilities"\)/);
});

test("taxonomy page checks categories and preserves the full response", () => {
  assert.match(taxonomyHtml, /value="15724"/);
  assert.match(taxonomyHtml, /data-category-id="15709"/);
  assert.match(taxonomyHtml, /`\/api\/ebay\/taxonomy\/\$\{encodeURIComponent\(categoryId\)\}`/);
  assert.match(taxonomyHtml, /JSON\.stringify\(payload, null, 2\)/);
  assert.match(taxonomyHtml, /payload\.leafCategories/);
  assert.match(taxonomyHtml, /checkCategory\(category\.categoryId\)/);
  assert.match(taxonomyHtml, /fetch\(endpoint/);
  assert.match(taxonomyHtml, /configuredSubmit\.addEventListener\('click', \(\) => checkCategory\(\)\)/);
  assert.match(taxonomyHtml, /for \(const category of leafCategories\)/);
  assert.match(taxonomyHtml, /leafFilter\.addEventListener\('input'/);
  assert.doesNotMatch(taxonomyHtml, /const choices = tShirts\.length/);
  assert.match(serverSource, /app\.get\("\/api\/ebay\/taxonomy"[\s\S]*?EBAY_TSHIRT_CATEGORY_ID/);
});

test("taxonomy page loads the complete marketplace tree without a category ID", () => {
  assert.match(taxonomyHtml, /id="loadFullTree"[^>]*>List full category tree/);
  assert.match(taxonomyHtml, /fetch\('\/api\/ebay\/search-categories'/);
  assert.match(taxonomyHtml, /function renderTree\(payload\)/);
  assert.match(taxonomyHtml, /fullTreeSubmit\.addEventListener\('click', loadFullTree\)/);
  assert.match(taxonomyHtml, /\n    loadFullTree\(\);/);
  assert.match(serverSource, /app\.get\("\/api\/ebay\/search-categories"/);
});
