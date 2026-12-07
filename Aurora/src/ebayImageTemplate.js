import path from "path";
import { fileURLToPath } from "url";
import Jimp from "jimp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const EBAY_TEMPLATE_PATH = path.join(__dirname, "../assets/ebay-tshirt-template.png");
export const EBAY_ARTWORK_AREA = Object.freeze({ x: 412, y: 408, width: 431, height: 431 });

/**
 * Place generated artwork in the white print area of Aurora's eBay shirt
 * mockup. Artwork is scaled down proportionally rather than cropped.
 */
export async function createEbayTemplateImage(sourcePath, outputPath, options = {}) {
  const template = await Jimp.read(options.templatePath || EBAY_TEMPLATE_PATH);
  const artwork = await Jimp.read(sourcePath);
  const area = options.artworkArea || EBAY_ARTWORK_AREA;

  const scale = Math.min(area.width / artwork.bitmap.width, area.height / artwork.bitmap.height);
  const width = Math.max(1, Math.round(artwork.bitmap.width * scale));
  const height = Math.max(1, Math.round(artwork.bitmap.height * scale));
  artwork.resize(width, height);

  const x = area.x + Math.floor((area.width - width) / 2);
  const y = area.y + Math.floor((area.height - height) / 2);
  template.composite(artwork, x, y);

  await template.writeAsync(outputPath);
  return outputPath;
}
