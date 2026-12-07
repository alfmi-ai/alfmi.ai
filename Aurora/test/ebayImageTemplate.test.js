import test from "node:test";
import assert from "node:assert/strict";
import os from "os";
import path from "path";
import { mkdtemp, rm } from "fs/promises";
import Jimp from "jimp";
import { createEbayTemplateImage } from "../src/ebayImageTemplate.js";

test("eBay mockup centers artwork inside the configured template area", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "ebay-template-test-"));
  try {
    const templatePath = path.join(directory, "template.png");
    const artworkPath = path.join(directory, "artwork.png");
    const outputPath = path.join(directory, "output.png");
    await new Jimp(100, 100, 0xffffffff).writeAsync(templatePath);
    await new Jimp(20, 10, 0xff0000ff).writeAsync(artworkPath);

    await createEbayTemplateImage(artworkPath, outputPath, {
      templatePath,
      artworkArea: { x: 20, y: 20, width: 40, height: 40 }
    });

    const output = await Jimp.read(outputPath);
    assert.equal(output.getPixelColor(20, 20), 0xffffffff);
    assert.equal(output.getPixelColor(20, 30), 0xff0000ff);
    assert.equal(output.getPixelColor(59, 49), 0xff0000ff);
    assert.equal(output.getPixelColor(20, 50), 0xffffffff);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
