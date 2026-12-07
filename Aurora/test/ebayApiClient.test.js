import assert from "node:assert/strict";
import test from "node:test";
import { createBusinessPolicy, createTshirtListing, getCategoryTaxonomy, getEbayConfig, listBusinessPolicies, listEbayOffers, listInventoryLocations, searchCategoryTree } from "../src/ebayApiClient.js";

const env = {
  EBAY_OAUTH_TOKEN: "token",
  EBAY_CATEGORY_TREE_ID: "0",
  EBAY_MERCHANT_LOCATION_KEY: "warehouse",
  EBAY_FULFILLMENT_POLICY_ID: "shipping-policy",
  EBAY_PAYMENT_POLICY_ID: "payment-policy",
  EBAY_RETURN_POLICY_ID: "return-policy"
};

test("getEbayConfig requires listing policy configuration", () => {
  assert.throws(() => getEbayConfig({ EBAY_OAUTH_TOKEN: "token" }), /EBAY_MERCHANT_LOCATION_KEY/);
});

test("createTshirtListing sends multiple FTP image URLs and publishes the offer", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    let payload = {};
    if (url.includes("get_category_subtree")) {
      payload = { categorySubtreeNode: { category: { categoryId: "15709" }, leafCategoryTreeNode: true } };
    } else if (url.includes("get_item_aspects_for_category")) {
      payload = { aspects: [] };
    } else if (url.endsWith("/offer")) {
      payload = { offerId: "offer-123" };
    } else if (url.endsWith("/publish")) {
      payload = { listingId: "listing-456" };
    }
    return { ok: true, json: async () => payload };
  };
  const result = await createTshirtListing({
    sku: "SHIRT-1",
    title: "Test shirt",
    description: "A test shirt",
    price: 21.5,
    quantity: 3,
    size: "L",
    color: "Blue",
    imageUrls: ["https://images.example/one.png", "https://images.example/two.png"]
  }, { env, fetchImpl });

  assert.equal(calls.length, 5);
  assert.match(calls[0].url, /get_category_subtree\?category_id=15709$/);
  assert.match(calls[1].url, /get_item_aspects_for_category\?category_id=15709$/);
  assert.deepEqual(JSON.parse(calls[2].options.body).product.imageUrls, [
    "https://images.example/one.png",
    "https://images.example/two.png"
  ]);
  assert.equal(JSON.parse(calls[3].options.body).listingPolicies.fulfillmentPolicyId, "shipping-policy");
  assert.match(calls[4].url, /offer\/offer-123\/publish$/);
  assert.equal(result.listingUrl, "https://www.ebay.com/itm/listing-456");
});

test("createTshirtListing surfaces eBay API messages", async () => {
  const fetchImpl = async url => {
    if (url.includes("get_category_subtree")) {
      return { ok: true, json: async () => ({ categorySubtreeNode: { category: { categoryId: "15709" }, leafCategoryTreeNode: true } }) };
    }
    if (url.includes("get_item_aspects_for_category")) {
      return { ok: true, json: async () => ({ aspects: [] }) };
    }
    return {
      ok: false,
      status: 400,
      json: async () => ({ errors: [{ message: "Invalid category aspect" }] })
    };
  };
  await assert.rejects(
    createTshirtListing({
      sku: "SHIRT-2", title: "Test", description: "Test", price: 10, quantity: 1, imageUrls: ["https://images.example/a.png"]
    }, { env, fetchImpl }),
    /Invalid category aspect \(PUT \/sell\/inventory\/v1\/inventory_item\/SHIRT-2\)/
  );
});

test("createTshirtListing rejects a parent category before creating inventory resources", async () => {
  const calls = [];
  const parentEnv = { ...env, EBAY_TSHIRT_CATEGORY_ID: "15724" };
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      json: async () => ({
        categorySubtreeNode: {
          category: { categoryId: "15724", categoryName: "Clothing" },
          childCategoryTreeNodes: [{ category: { categoryId: "15687", categoryName: "Men's T-Shirts" } }]
        }
      })
    };
  };

  await assert.rejects(
    createTshirtListing({
      sku: "SHIRT-PARENT", title: "Test", description: "Test", price: 10, quantity: 1, imageUrls: ["https://images.example/a.png"]
    }, { env: parentEnv, fetchImpl }),
    /EBAY_TSHIRT_CATEGORY_ID 15724 is not a leaf category\. Suggested leaf categories: Men's T-Shirts \(15687\)\./
  );

  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /get_category_subtree\?category_id=15724$/);
  assert.ok(calls.every(call => !call.url.includes("/sell/inventory/")));
});

test("listInventoryLocations retrieves locations with the configured OAuth token", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      json: async () => ({ locations: [{ merchantLocationKey: "warehouse" }], total: 1 })
    };
  };

  const result = await listInventoryLocations({
    env: { EBAY_OAUTH_TOKEN: "location-token" },
    fetchImpl
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.ebay.com/sell/inventory/v1/location");
  assert.equal(calls[0].options.method, "GET");
  assert.equal(calls[0].options.headers.Authorization, "Bearer location-token");
  assert.equal(calls[0].options.headers["Content-Language"], "en-US");
  assert.equal(calls[0].options.body, undefined);
  assert.equal(result.locations[0].merchantLocationKey, "warehouse");
});

test("listEbayOffers paginates and returns normalized listing title data", async () => {
  const calls = [];
  const pages = [
    { offers: [{ sku: "SKU 1", offerId: "offer-1", status: "PUBLISHED", listing: { listingId: "listing-1", title: "First title" }, pricingSummary: { price: { value: "19.99" } } }], cursor: "next page" },
    { offers: [{ sku: "SKU-2", offerId: "offer-2", listingIds: ["listing-2"] }] }
  ];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => pages.shift() };
  };

  const result = await listEbayOffers({ EBAY_OAUTH_TOKEN: "offers-token" }, fetchImpl);

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://api.ebay.com/sell/inventory/v1/offer?limit=200&marketplace_ids=EBAY_US");
  assert.equal(calls[1].url, "https://api.ebay.com/sell/inventory/v1/offer?limit=200&marketplace_ids=EBAY_US&cursor=next%20page");
  assert.equal(calls[0].options.headers.Authorization, "Bearer offers-token");
  assert.deepEqual(result, [
    { sku: "SKU 1", listingId: "listing-1", offerId: "offer-1", title: "First title", status: "PUBLISHED", price: "19.99" },
    { sku: "SKU-2", listingId: "listing-2", offerId: "offer-2", title: "", status: "", price: null }
  ]);
});

test("listBusinessPolicies retrieves the selected policy type and marketplace", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ returnPolicies: [] }) };
  };
  await listBusinessPolicies("return", {
    env: { EBAY_OAUTH_TOKEN: "policy-token", EBAY_MARKETPLACE_ID: "EBAY_GB" }, fetchImpl
  });
  assert.equal(calls[0].url, "https://api.ebay.com/sell/account/v1/return_policy?marketplace_id=EBAY_GB");
  assert.equal(calls[0].options.headers.Authorization, "Bearer policy-token");
  assert.equal(calls[0].options.method, "GET");
});

test("createBusinessPolicy posts the supplied policy", async () => {
  const calls = [];
  const policy = { name: "No Returns", marketplaceId: "EBAY_US", returnsAccepted: false };
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ returnPolicyId: "619123" }) };
  };
  const result = await createBusinessPolicy("return", policy, {
    env: { EBAY_OAUTH_TOKEN: "policy-token" }, fetchImpl
  });
  assert.equal(calls[0].url, "https://api.ebay.com/sell/account/v1/return_policy");
  assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].options.body), policy);
  assert.equal(result.returnPolicyId, "619123");
});

test("business policy helpers reject unknown policy types", async () => {
  await assert.rejects(
    listBusinessPolicies("unknown", { env: { EBAY_OAUTH_TOKEN: "token" }, fetchImpl: async () => ({}) }),
    /Unsupported eBay business policy type/
  );
});

test("searchCategoryTree resolves and lists the full marketplace tree without environment category IDs", async () => {
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url);
    return {
      ok: true,
      json: async () => url.includes("get_default_category_tree_id") ? { categoryTreeId: "0" } : ({
        rootCategoryNode: {
          category: { categoryId: "0", categoryName: "Root" },
          childCategoryTreeNodes: [{
            category: { categoryId: "11450", categoryName: "Clothing" },
            childCategoryTreeNodes: [{ category: { categoryId: "15687", categoryName: "Men's T-Shirts" }, leafCategoryTreeNode: true }]
          }]
        }
      })
    };
  };

  const result = await searchCategoryTree("", {
    env: {
      EBAY_OAUTH_TOKEN: "taxonomy-token",
      EBAY_MARKETPLACE_ID: "EBAY_GB",
      EBAY_CATEGORY_TREE_ID: "ignored-tree",
      EBAY_TSHIRT_CATEGORY_ID: "ignored-category"
    },
    fetchImpl
  });

  assert.match(calls[0], /get_default_category_tree_id\?marketplace_id=EBAY_GB$/);
  assert.match(calls[1], /category_tree\/0$/);
  assert.ok(calls.every(url => !url.includes("ignored-tree") && !url.includes("ignored-category")));
  assert.deepEqual(result.matches.map(category => ({ id: category.categoryId, depth: category.depth, leaf: category.isLeaf })), [
    { id: "0", depth: 0, leaf: false },
    { id: "11450", depth: 1, leaf: false },
    { id: "15687", depth: 2, leaf: true }
  ]);
  assert.equal(result.matches[2].categoryPath, "Root > Clothing > Men's T-Shirts");
});

test("searchCategoryTree filters category names case-insensitively", async () => {
  const fetchImpl = async url => ({
    ok: true,
    json: async () => url.includes("get_default_category_tree_id") ? { categoryTreeId: "0" } : ({
      rootCategoryNode: {
        category: { categoryId: "0", categoryName: "Root" },
        childCategoryTreeNodes: [
          { category: { categoryId: "1", categoryName: "T-Shirts" } },
          { category: { categoryId: "2", categoryName: "Shoes" } }
        ]
      }
    })
  });

  const result = await searchCategoryTree("t-SHIRT", { env: { EBAY_OAUTH_TOKEN: "token" }, fetchImpl });
  assert.deepEqual(result.matches.map(category => category.categoryId), ["1"]);
  assert.equal(result.query, "t-shirt");
});

test("getCategoryTaxonomy treats category 15687 as a leaf and retrieves its aspects", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const payload = url.includes("get_default_category_tree_id")
      ? { categoryTreeId: "0" }
      : url.includes("get_category_subtree")
      ? { categorySubtreeNode: { category: { categoryId: "15687" }, leafCategoryTreeNode: true } }
      : { aspects: [{ localizedAspectName: "Brand", aspectConstraint: { aspectRequired: true } }] };
    return { ok: true, json: async () => payload };
  };

  const result = await getCategoryTaxonomy("15687", {
    env: { EBAY_OAUTH_TOKEN: "taxonomy-token" },
    fetchImpl
  });

  assert.equal(calls.length, 3);
  assert.ok(calls.every(call => call.options.headers.Authorization === "Bearer taxonomy-token"));
  assert.ok(calls.some(call => call.url.endsWith("/get_default_category_tree_id?marketplace_id=EBAY_US")));
  assert.ok(calls.some(call => call.url.endsWith("/category_tree/0/get_category_subtree?category_id=15687")));
  assert.ok(calls.some(call => call.url.endsWith("/category_tree/0/get_item_aspects_for_category?category_id=15687")));
  assert.deepEqual(result, {
    categoryTreeId: "0",
    categoryId: "15687",
    isLeaf: true,
    aspects: [{ localizedAspectName: "Brand", aspectConstraint: { aspectRequired: true } }]
  });
});

test("getCategoryTaxonomy returns leaf descendants instead of requesting aspects for a parent", async () => {
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url);
    return {
      ok: true,
      json: async () => url.includes("get_default_category_tree_id") ? { categoryTreeId: "0" } : ({
        categorySubtreeNode: {
          category: { categoryId: "15724", categoryName: "Clothing" },
          childCategoryTreeNodes: [{ category: { categoryId: "15687", categoryName: "Men's T-Shirts" } }]
        }
      })
    };
  };

  const result = await getCategoryTaxonomy("15724", {
    env: { EBAY_OAUTH_TOKEN: "taxonomy-token" }, fetchImpl
  });

  assert.equal(calls.length, 2);
  assert.match(calls[1], /get_category_subtree\?category_id=15724$/);
  assert.ok(calls.every(url => !url.includes("get_item_aspects_for_category")));
  assert.deepEqual(result.leafCategories, [{
    categoryId: "15687",
    categoryName: "Men's T-Shirts",
    categoryPath: "Clothing > Men's T-Shirts"
  }]);
});

test("getCategoryTaxonomy supports a configured category tree", async () => {
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url);
    return {
      ok: true,
      json: async () => ({ categorySubtreeNode: { category: { categoryId: "123" }, leafCategoryTreeNode: true } })
    };
  };

  await getCategoryTaxonomy("123", {
    env: { EBAY_OAUTH_TOKEN: "taxonomy-token", EBAY_CATEGORY_TREE_ID: "15" }, fetchImpl
  });

  assert.match(calls[0], /category_tree\/15\/get_category_subtree\?category_id=123$/);
  assert.ok(calls.every(url => !url.includes("get_default_category_tree_id")));
});

test("getCategoryTaxonomy resolves the category tree for the configured marketplace", async () => {
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url);
    const payload = url.includes("get_default_category_tree_id")
      ? { categoryTreeId: "3" }
      : { categorySubtreeNode: { category: { categoryId: "123" }, leafCategoryTreeNode: true } };
    return { ok: true, json: async () => payload };
  };

  await getCategoryTaxonomy("123", {
    env: { EBAY_OAUTH_TOKEN: "taxonomy-token", EBAY_MARKETPLACE_ID: "EBAY_GB" }, fetchImpl
  });

  assert.match(calls[0], /get_default_category_tree_id\?marketplace_id=EBAY_GB$/);
  assert.match(calls[1], /category_tree\/3\/get_category_subtree\?category_id=123$/);
});

test("getCategoryTaxonomy rejects a missing default category tree", async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({}) });

  await assert.rejects(
    getCategoryTaxonomy("15724", { env: { EBAY_OAUTH_TOKEN: "taxonomy-token" }, fetchImpl }),
    /did not include a category tree for marketplace EBAY_US/
  );
});

test("getCategoryTaxonomy rejects a malformed subtree response", async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({}) });

  await assert.rejects(
    getCategoryTaxonomy("15724", { env: { EBAY_OAUTH_TOKEN: "taxonomy-token", EBAY_CATEGORY_TREE_ID: "0" }, fetchImpl }),
    /taxonomy response did not include category 15724/
  );
});
