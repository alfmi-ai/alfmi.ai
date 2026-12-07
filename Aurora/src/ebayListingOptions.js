const DEFAULT_TSHIRT_COLORS = ["Black", "White", "Grey"];

export function getEbayTshirtColors(env = process.env) {
  const configured = String(env.EBAY_TSHIRT_COLORS || "")
    .split(",")
    .map(color => color.trim())
    .filter(Boolean);
  const colors = configured.length ? configured : DEFAULT_TSHIRT_COLORS;

  const seen = new Set();
  return colors.filter(color => {
    const normalized = color.toLowerCase();
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

export function resolveEbayTshirtColor(value, env = process.env) {
  const colors = getEbayTshirtColors(env);
  const requested = String(value || "").trim().toLowerCase();
  return colors.find(color => color.toLowerCase() === requested) || null;
}
