import fs from "node:fs";
import https from "node:https";
import tls from "node:tls";

const CA_ENV_VARS = ["KAT_CA_CERT", "NODE_EXTRA_CA_CERTS"];

let cachedTlsConfig = null;

function envFlag(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return (
    normalized === "1" ||
    normalized === "true" ||
    normalized === "yes" ||
    normalized === "on"
  );
}

export function getKatChatConfig(env = process.env) {
  return {
    apiKey: env.KAT_API_KEY || env.OPENROUTER_API_KEY || "",
    baseURL: env.KAT_BASE_URL || env.OPENAI_BASE_URL || undefined
  };
}

export function getKatCaPath(env = process.env) {
  for (const name of CA_ENV_VARS) {
    const value = (env[name] || "").trim();
    if (value) return value;
  }
  return "";
}

/**
 * `KAT_TLS_INSECURE=true` (or 1/yes/on) disables certificate verification for
 * KAT requests only. Use it for an expired or self-signed KAT certificate when
 * fixing trust is not possible. Prefer `KAT_CA_CERT` whenever the CA is known.
 */
export function isKatTlsInsecure(env = process.env) {
  return envFlag(env.KAT_TLS_INSECURE);
}

/**
 * Build the TLS options used for the KAT endpoint.
 *
 * `NODE_EXTRA_CA_CERTS` is only read by Node at process startup, so it cannot be
 * set from `.env` (dotenv runs later). This helper reads the CA at call time,
 * after dotenv has loaded, so `KAT_CA_CERT` in `.env` works without exporting.
 *
 * When `KAT_TLS_INSECURE` is enabled, the returned agent accepts expired and
 * otherwise untrusted certificates. The override applies only to the KAT
 * client's agent; other outbound TLS connections keep normal verification.
 */
export function getKatTlsConfig(env = process.env) {
  const caPath = getKatCaPath(env);
  const insecure = isKatTlsInsecure(env);
  if (!caPath && !insecure) {
    return { caPath: "", ca: null, agent: null };
  }

  const cacheKey = `${insecure ? "insecure" : "verify"}:${caPath}`;
  if (cachedTlsConfig && cachedTlsConfig.cacheKey === cacheKey) {
    return cachedTlsConfig.tls;
  }

  let result;
  if (insecure) {
    result = {
      caPath,
      ca: null,
      agent: new https.Agent({ rejectUnauthorized: false, keepAlive: true })
    };
    console.warn(
      "[KAT] KAT_TLS_INSECURE is set: TLS certificate verification is disabled for KAT requests."
    );
  } else {
    const ca = fs.readFileSync(caPath, "utf8");

    // Extend Node's default trust store at runtime when the API is available
    // (Node >= 22.19 / >= 24.6). This also covers fetch/undici callers.
    if (
      typeof tls.getCACertificates === "function" &&
      typeof tls.setDefaultCACertificates === "function"
    ) {
      try {
        const defaults = tls.getCACertificates("default");
        if (!defaults.some((entry) => String(entry).trim() === ca.trim())) {
          tls.setDefaultCACertificates([...defaults, ca]);
        }
      } catch (error) {
        console.warn(
          `[Server Debug] Could not extend the default CA store with ${caPath}: ${error.message}`
        );
      }
    }

    let agentCa = ca;
    if (typeof tls.getCACertificates === "function") {
      try {
        agentCa = [...tls.getCACertificates("default"), ca];
      } catch {
        agentCa = ca;
      }
    }

    result = {
      caPath,
      ca,
      agent: new https.Agent({ ca: agentCa, keepAlive: true })
    };
  }

  cachedTlsConfig = { cacheKey, tls: result };
  return result;
}

export function applyKatCaTrust(env = process.env) {
  if (isKatTlsInsecure(env)) return "";
  return getKatTlsConfig(env).caPath;
}
