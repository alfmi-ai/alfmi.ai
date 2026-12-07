const DEFAULT_API_BASE = "https://api.ebay.com";

function required(env, key) {
  const value = String(env[key] || "").trim();
  if (!value) throw new Error(`${key} is not configured`);
  return value;
}

export function getEbayConfig(env = process.env) {
  return {
    apiBase: (env.EBAY_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, ""),
    token: required(env, "EBAY_OAUTH_TOKEN"),
    marketplaceId: env.EBAY_MARKETPLACE_ID || "EBAY_US",
    merchantLocationKey: required(env, "EBAY_MERCHANT_LOCATION_KEY"),
    categoryId: env.EBAY_TSHIRT_CATEGORY_ID || "15709",
    fulfillmentPolicyId: required(env, "EBAY_FULFILLMENT_POLICY_ID"),
    paymentPolicyId: required(env, "EBAY_PAYMENT_POLICY_ID"),
    returnPolicyId: required(env, "EBAY_RETURN_POLICY_ID"),
    currency: env.EBAY_CURRENCY || "USD"
  };
}

function getEbayAccessConfig(env = process.env) {
  return {
    apiBase: (env.EBAY_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, ""),
    token: required(env, "EBAY_OAUTH_TOKEN")
  };
}

async function ebayRequest(config, endpoint, method, body, fetchImpl) {
  const response = await fetchImpl(`${config.apiBase}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
      "Content-Language": "en-US",
      "Accept-Language": "en-US"
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.errors?.map(item => item.message).filter(Boolean).join("; ");
    const reason = detail || `eBay API request failed with HTTP ${response.status}`;
    throw new Error(`${reason} (${method} ${endpoint})`);
  }
  return payload;
}

export async function listInventoryLocations(options = {}) {
  const config = getEbayAccessConfig(options.env || process.env);
  const fetchImpl = options.fetchImpl || fetch;
  return ebayRequest(config, "/sell/inventory/v1/location", "GET", undefined, fetchImpl);
}

export async function listEbayOffers(env = process.env, fetchImpl = fetch) {
  const config = getEbayAccessConfig(env);
  let cursor = "";
  const titles = [];

  do {
    let endpoint = "/sell/inventory/v1/offer?limit=200&marketplace_ids=EBAY_US";
    if (cursor) endpoint += `&cursor=${encodeURIComponent(cursor)}`;

    const page = await ebayRequest(config, endpoint, "GET", undefined, fetchImpl);
    const offers = Array.isArray(page.offers) ? page.offers : [];

    for (const offer of offers) {
      const listing = offer.listing || {};
      titles.push({
        sku: offer.sku || "",
        listingId: listing.listingId || offer.listingIds?.[0] || "",
        offerId: offer.offerId,
        title: listing.title || "",
        status: offer.status || "",
        price: offer.pricingSummary?.price?.value || null
      });
    }

    cursor = page.cursor || "";
  } while (cursor);

  return titles;
}

const BUSINESS_POLICY_TYPES = {
  fulfillment: "fulfillment_policy",
  payment: "payment_policy",
  return: "return_policy"
};

function businessPolicyEndpoint(type) {
  const endpoint = BUSINESS_POLICY_TYPES[type];
  if (!endpoint) throw new Error(`Unsupported eBay business policy type: ${type}`);
  return `/sell/account/v1/${endpoint}`;
}

export async function listBusinessPolicies(type, options = {}) {
  const config = getEbayAccessConfig(options.env || process.env);
  const fetchImpl = options.fetchImpl || fetch;
  const marketplaceId = options.marketplaceId || options.env?.EBAY_MARKETPLACE_ID || process.env.EBAY_MARKETPLACE_ID || "EBAY_US";
  const query = `marketplace_id=${encodeURIComponent(marketplaceId)}`;
  return ebayRequest(config, `${businessPolicyEndpoint(type)}?${query}`, "GET", undefined, fetchImpl);
}

export async function createBusinessPolicy(type, policy, options = {}) {
  const config = getEbayAccessConfig(options.env || process.env);
  const fetchImpl = options.fetchImpl || fetch;
  return ebayRequest(config, businessPolicyEndpoint(type), "POST", policy, fetchImpl);
}

export async function searchCategoryTree(query = "", options = {}) {
  const env = options.env || process.env;
  const config = getEbayAccessConfig(env);
  const fetchImpl = options.fetchImpl || fetch;
  const marketplaceId = options.marketplaceId ?? env.EBAY_MARKETPLACE_ID ?? "EBAY_US";

  // Always resolve the marketplace's current tree. This intentionally does not
  // use EBAY_CATEGORY_TREE_ID or any listing category ID from the environment.
  const treeResult = await ebayRequest(
    config,
    `/commerce/taxonomy/v1/get_default_category_tree_id?marketplace_id=${encodeURIComponent(String(marketplaceId))}`,
    "GET",
    undefined,
    fetchImpl
  );
  const categoryTreeId = String(treeResult.categoryTreeId ?? "").trim();
  if (!categoryTreeId) {
    throw new Error(`eBay taxonomy response did not include a category tree for marketplace ${marketplaceId}`);
  }

  const tree = await ebayRequest(
    config,
    `/commerce/taxonomy/v1/category_tree/${encodeURIComponent(categoryTreeId)}`,
    "GET",
    undefined,
    fetchImpl
  );
  const rootNode = tree?.rootCategoryNode;
  if (!rootNode?.category?.categoryId) {
    throw new Error("eBay category tree response did not include a root node");
  }

  const needle = String(query || "").trim().toLowerCase();
  const matches = [];
  const visit = (node, path = [], depth = 0) => {
    if (!node || typeof node !== "object") return;
    const category = node.category;
    const nextPath = category?.categoryName ? [...path, category.categoryName] : path;
    const children = Array.isArray(node.childCategoryTreeNodes) ? node.childCategoryTreeNodes : [];
    const isLeaf = node.leafCategoryTreeNode === true || children.length === 0;
    if (category?.categoryId && category?.categoryName && (!needle || category.categoryName.toLowerCase().includes(needle))) {
      matches.push({
        categoryId: String(category.categoryId),
        categoryName: category.categoryName,
        isLeaf,
        depth,
        categoryPath: nextPath.join(" > ")
      });
    }
    children.forEach(child => visit(child, nextPath, depth + 1));
  };
  visit(rootNode);

  return { categoryTreeId, marketplaceId: String(marketplaceId), query: needle, matches };
}

export async function getCategoryTaxonomy(categoryId, options = {}) {
  const env = options.env || process.env;
  const config = getEbayAccessConfig(env);
  const fetchImpl = options.fetchImpl || fetch;
  let categoryTreeId = options.categoryTreeId ?? env.EBAY_CATEGORY_TREE_ID;
  if (categoryTreeId === undefined || String(categoryTreeId).trim() === "") {
    const marketplaceId = options.marketplaceId ?? env.EBAY_MARKETPLACE_ID ?? "EBAY_US";
    const treeResult = await ebayRequest(
      config,
      `/commerce/taxonomy/v1/get_default_category_tree_id?marketplace_id=${encodeURIComponent(String(marketplaceId))}`,
      "GET",
      undefined,
      fetchImpl
    );
    categoryTreeId = treeResult.categoryTreeId;
    if (categoryTreeId === undefined || String(categoryTreeId).trim() === "") {
      throw new Error(`eBay taxonomy response did not include a category tree for marketplace ${marketplaceId}`);
    }
  }
  categoryTreeId = String(categoryTreeId).trim();
  const encodedCategoryId = encodeURIComponent(String(categoryId));
  const encodedTreeId = encodeURIComponent(categoryTreeId);
  const basePath = `/commerce/taxonomy/v1/category_tree/${encodedTreeId}`;
  const subtree = await ebayRequest(config, `${basePath}/get_category_subtree?category_id=${encodedCategoryId}`, "GET", undefined, fetchImpl);
  const rootNode = subtree.categorySubtreeNode;
  if (!rootNode?.category?.categoryId) {
    throw new Error(`eBay taxonomy response did not include category ${categoryId}`);
  }
  const rootChildren = Array.isArray(rootNode?.childCategoryTreeNodes) ? rootNode.childCategoryTreeNodes : [];
  const isLeaf = rootNode?.leafCategoryTreeNode === true || rootChildren.length === 0;

  // eBay only exposes aspects for leaf categories. For a parent, return its leaf
  // descendants instead of making a request that eBay will always reject.
  if (!isLeaf) {
    const leafCategories = [];
    const visit = (node, path = []) => {
      if (!node || typeof node !== "object") return;
      const category = node.category;
      const nextPath = category?.categoryName ? [...path, category.categoryName] : path;
      const children = Array.isArray(node.childCategoryTreeNodes) ? node.childCategoryTreeNodes : [];
      if (category?.categoryId && children.length === 0) {
        leafCategories.push({
          categoryId: String(category.categoryId),
          categoryName: category.categoryName || "Unnamed category",
          categoryPath: nextPath.join(" > ")
        });
        return;
      }
      children.forEach(child => visit(child, nextPath));
    };
    visit(rootNode);

    return {
      categoryTreeId,
      categoryId: String(categoryId),
      isLeaf: false,
      aspects: [],
      leafCategories
    };
  }

  const aspectResult = await ebayRequest(config, `${basePath}/get_item_aspects_for_category?category_id=${encodedCategoryId}`, "GET", undefined, fetchImpl);

  return {
    categoryTreeId,
    categoryId: String(categoryId),
    isLeaf,
    aspects: Array.isArray(aspectResult.aspects) ? aspectResult.aspects : []
  };
}

export async function createTshirtListing(input, options = {}) {
  const env = options.env || process.env;
  const config = getEbayConfig(env);
  const fetchImpl = options.fetchImpl || fetch;
  const sku = input.sku;
  const aspects = {
    Brand: [input.brand || "Unbranded"],
    Department: [input.department || "Unisex Adults"],
    "Size Type": [input.sizeType || "Regular"],
    Size: [input.size || "M"],
    Color: [input.color || "Black"],
    "Sleeve Length": [input.sleeveLength || "Short Sleeve"],
    Neckline: [input.neckline || "Crew Neck"],
    Material: [input.material || "Cotton"]
  };

  // Validate before creating or updating any Inventory API resources. An offer
  // can only use a leaf category, and failed retries otherwise leave unpublished
  // offers behind in the seller account.
  const taxonomy = await getCategoryTaxonomy(config.categoryId, { env, fetchImpl });
  if (!taxonomy.isLeaf) {
    const tshirtCategories = taxonomy.leafCategories.filter(category => /t[\s-]?shirts?/i.test(category.categoryName));
    const suggestedCategories = tshirtCategories.length ? tshirtCategories : taxonomy.leafCategories;
    const suggestions = suggestedCategories
      .slice(0, 10)
      .map(category => `${category.categoryName} (${category.categoryId})`)
      .join(", ");
    const suggestionText = suggestions ? ` Suggested leaf categories: ${suggestions}.` : "";
    throw new Error(`EBAY_TSHIRT_CATEGORY_ID ${config.categoryId} is not a leaf category.${suggestionText}`);
  }

  await ebayRequest(config, `/sell/inventory/v1/inventory_item/${encodeURIComponent(sku)}`, "PUT", {
    availability: { shipToLocationAvailability: { quantity: input.quantity } },
    condition: "NEW",
    product: {
      title: input.title,
      description: input.description,
      aspects,
      imageUrls: input.imageUrls
    }
  }, fetchImpl);

  const offer = await ebayRequest(config, "/sell/inventory/v1/offer", "POST", {
    sku,
    marketplaceId: config.marketplaceId,
    format: "FIXED_PRICE",
    availableQuantity: input.quantity,
    categoryId: config.categoryId,
    merchantLocationKey: config.merchantLocationKey,
    pricingSummary: { price: { value: input.price.toFixed(2), currency: config.currency } },
    listingDescription: input.description,
    listingPolicies: {
      fulfillmentPolicyId: config.fulfillmentPolicyId,
      paymentPolicyId: config.paymentPolicyId,
      returnPolicyId: config.returnPolicyId
    }
  }, fetchImpl);
  const published = await ebayRequest(config, `/sell/inventory/v1/offer/${encodeURIComponent(offer.offerId)}/publish`, "POST", undefined, fetchImpl);
  return { sku, offerId: offer.offerId, listingId: published.listingId, listingUrl: `https://www.ebay.com/itm/${published.listingId}` };
}
