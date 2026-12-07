import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const html = fs.readFileSync(new URL("../public/aurora.html", import.meta.url), "utf8");
const script = fs.readFileSync(new URL("../public/main.js", import.meta.url), "utf8");

test("image sidebar provides an eBay upload action only for generated images", () => {
  assert.match(script, /if\(f\.source === "Generated"\)/);
  assert.match(script, /ebayBtn\.textContent = "eBay Upload"/);
});

test("eBay modal supports selecting multiple product images", () => {
  assert.match(html, /id="ebayListingImages"/);
  assert.match(script, /querySelectorAll\('#ebayListingImages input\[name="ebayImage"\]:checked'\)/);
  assert.match(script, /fetch\("\/api\/ebay\/list-tshirt"/);
});

test("eBay modal explains that SFTP images are retrieved over HTTP", () => {
  assert.match(html, /copied by SFTP/);
  assert.match(html, /verified through your public HTTP image server/);
});

test("eBay modal loads its shirt color choices from the server", () => {
  assert.match(html, /<select id="ebayListingColor"/);
  assert.match(script, /fetch\("\/api\/ebay\/listing-options"\)/);
  assert.match(script, /options\.colors\.map/);
});

test("every sidebar image row includes an editable Printify URL field", () => {
  assert.match(html, /<th data-col="productUrl">Printify URL<\/th>/);
  assert.match(script, /printifyUrlInput\.value = f\.productUrl \|\| ""/);
  assert.match(script, /JSON\.stringify\(\{ name: displayName, productUrl \}\)/);
  assert.match(script, /tdPrintifyUrl\.append\(printifyUrlInput, printifyUrlLink\)/);
});
