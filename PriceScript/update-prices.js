// update-prices.js

const axios = require('axios');

const PRINTIFY_API_BASE = 'https://api.printify.com/v1';
const STORE_ID = process.env.PRINTIFY_SHOP_ID;
const PRODUCT_ID = process.env.PRINTIFY_PRODUCT_ID;
const NEW_PRICE = Number(process.env.PRICE_USD);
const PRICE_CENTS = Math.round(NEW_PRICE * 100); // Printify expects integer prices in cents
const API_TOKEN = process.env.PRINTIFY_API_TOKEN;  // set this in your shell

if (!API_TOKEN) {
  console.error('Error: Please set the PRINTIFY_API_TOKEN environment variable.');
  process.exit(1);
}

if (!STORE_ID || !PRODUCT_ID) {
  console.error('Error: Please set the PRINTIFY_SHOP_ID and PRINTIFY_PRODUCT_ID environment variables.');
  process.exit(1);
}

if (!Number.isFinite(NEW_PRICE) || NEW_PRICE <= 0) {
  console.error('Error: Please set the PRICE_USD environment variable to a positive number.');
  process.exit(1);
}

async function updateProductVariantsPrice() {
  try {
    // 1. Fetch current product data
    const { data: product } = await axios.get(
      `${PRINTIFY_API_BASE}/shops/${STORE_ID}/products/${PRODUCT_ID}.json`, 
      { headers: { Authorization: `Bearer ${API_TOKEN}` } }
    );

    // 2. Build updated variants array
    const updatedVariants = product.variants.map(variant => ({
      id: variant.id,
      price: PRICE_CENTS
    }));

    // 3. Send update request
    const payload = { variants: updatedVariants };
    const { data: updated } = await axios.put(
      `${PRINTIFY_API_BASE}/shops/${STORE_ID}/products/${PRODUCT_ID}.json`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${API_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('Successfully updated variant prices:', updated);
  } catch (err) {
    const msg = err.response?.data || err.message;
    console.error('Failed to update prices:', msg);
    process.exit(1);
  }
}

updateProductVariantsPrice();
