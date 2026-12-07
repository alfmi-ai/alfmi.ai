import assert from "node:assert/strict";
import test from "node:test";
import { getEbayTshirtColors, resolveEbayTshirtColor } from "../src/ebayListingOptions.js";

test("eBay T-shirt colors default to black, white, and grey", () => {
  assert.deepEqual(getEbayTshirtColors({}), ["Black", "White", "Grey"]);
});

test("eBay T-shirt colors are configurable and de-duplicated", () => {
  assert.deepEqual(getEbayTshirtColors({ EBAY_TSHIRT_COLORS: " Black, White, black, Grey " }), ["Black", "White", "Grey"]);
});

test("eBay T-shirt color resolution only accepts configured choices", () => {
  const env = { EBAY_TSHIRT_COLORS: "Black" };
  assert.equal(resolveEbayTshirtColor("black", env), "Black");
  assert.equal(resolveEbayTshirtColor("White", env), null);
});
