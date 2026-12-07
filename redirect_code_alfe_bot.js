#!/usr/bin/env node

/**
 * Standalone replacement redirect server.
 *
 * Starts:
 *  - HTTP listener (default: 80) that redirects to https://code.alfmi.ai
 *  - HTTPS listener (default: 443) that redirects to https://code.alfmi.ai
 *
 * Environment variables:
 *  - REDIRECT_TARGET=https://code.alfmi.ai
 *  - HTTP_PORT=80
 *  - HTTPS_PORT=443
 *  - HTTPS_KEY_PATH=/path/to/key.pem
 *  - HTTPS_CERT_PATH=/path/to/cert.pem
 *  - HTTPS_SNI_CERTS=alfe.bot|/path/to/key.pem|/path/to/cert.pem,www.alfe.bot|/path/to/key.pem|/path/to/cert.pem
 *  - ALFMIR_SPLASH_IPNS_ID=k2k... (used when REDIRECT_TARGET is unset)
 *  - ALFMIR_SPLASH_GATEWAY=https://ipfs.io/ipns
 *  - REDIRECT_PRESERVE_PATH=true|false (defaults to false for the splash)
 *
 * Host-specific routes:
 *  - news.lochner.tech/.well-known/atproto-did serves the domain's AT Protocol DID
 *  - All other news.lochner.tech requests redirect to https://lemmy.lochner.tech
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');

function loadEnvFile(envPath) {
  const content = fs.readFileSync(envPath, 'utf8');
  const lines = content.split(/\r?\n/u);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const rawLine = lines[lineIndex];
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const separatorIndex = line.indexOf('=');
    if (separatorIndex <= 0) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) {
      continue;
    }

    let value = line.slice(separatorIndex + 1).trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && (value.length === 1 || !value.endsWith(quote))) {
      const valueLines = [value.slice(1)];

      while (lineIndex + 1 < lines.length) {
        lineIndex += 1;
        const nextLine = lines[lineIndex];

        if (nextLine.trimEnd().endsWith(quote)) {
          valueLines.push(nextLine.trimEnd().slice(0, -1));
          break;
        }

        valueLines.push(nextLine);
      }

      value = valueLines.join('\n').trim();
    } else if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

const dotenvPathCandidates = [
  path.join(__dirname, '.env'),
  path.join(__dirname, '.env.local'),
];

for (const dotenvPath of dotenvPathCandidates) {
  if (fs.existsSync(dotenvPath)) {
    loadEnvFile(dotenvPath);
  }
}

const splashIpnsId = String(process.env.ALFMIR_SPLASH_IPNS_ID || '').trim();
const splashGateway = String(process.env.ALFMIR_SPLASH_GATEWAY || 'https://ipfs.io/ipns').trim();
const defaultRedirectTarget = splashIpnsId
  ? `${splashGateway.replace(/\/$/u, '')}/${encodeURIComponent(splashIpnsId)}`
  : 'https://chat.alfmi.ai';
const REDIRECT_TARGET = String(process.env.REDIRECT_TARGET || defaultRedirectTarget).trim();
const REDIRECT_PRESERVE_PATH = process.env.REDIRECT_PRESERVE_PATH === undefined
  ? !splashIpnsId
  : String(process.env.REDIRECT_PRESERVE_PATH).toLowerCase() === 'true';
const HTTP_PORT = Number.parseInt(process.env.HTTP_PORT || '80', 10);
const HTTPS_PORT = Number.parseInt(process.env.HTTPS_PORT || '443', 10);

const CERT_DIR = path.join(__dirname, 'data', 'config');
const DEFAULT_KEY_PATH = path.join(CERT_DIR, 'redirect-selfsigned-key.pem');
const DEFAULT_CERT_PATH = path.join(CERT_DIR, 'redirect-selfsigned-cert.pem');
const HTTPS_KEY_PATH = process.env.HTTPS_KEY_PATH || DEFAULT_KEY_PATH;
const HTTPS_CERT_PATH = process.env.HTTPS_CERT_PATH || DEFAULT_CERT_PATH;
const HTTPS_SNI_CERTS = String(process.env.HTTPS_SNI_CERTS || '').trim();
const NEWS_HOST = 'news.lochner.tech';
const NEWS_REDIRECT_TARGET = 'https://lemmy.lochner.tech';
const NEWS_ATPROTO_DID_PATH = '/.well-known/atproto-did';
const NEWS_ATPROTO_DID = 'did:plc:ikc5s5ebbhbxqu5jmulny7wp';

function normalizeTarget(target) {
  if (!target) return 'https://chat.alfmi.ai';
  try {
    const url = new URL(target);
    if (!url.protocol || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
      return 'https://chat.alfmi.ai';
    }
    return url.toString().replace(/\/$/, '');
  } catch (_err) {
    return 'https://chat.alfmi.ai';
  }
}

const NORMALIZED_TARGET = normalizeTarget(REDIRECT_TARGET);

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function ensureSelfSignedCert() {
  ensureDir(CERT_DIR);

  if (fs.existsSync(HTTPS_KEY_PATH) && fs.existsSync(HTTPS_CERT_PATH)) {
    return;
  }

  const cn = process.env.SELFSIGNED_COMMON_NAME || os.hostname() || 'localhost';
  const tempConfigPath = path.join(CERT_DIR, `redirect-selfsigned-${Date.now()}.cnf`);
  const configContent = [
    '[req]',
    'default_bits = 2048',
    'prompt = no',
    'default_md = sha256',
    'x509_extensions = v3_req',
    'distinguished_name = dn',
    '',
    '[dn]',
    `CN = ${cn}`,
    '',
    '[v3_req]',
    'subjectAltName = @alt_names',
    '',
    '[alt_names]',
    `DNS.1 = ${cn}`,
    'DNS.2 = localhost',
    'IP.1 = 127.0.0.1',
    'IP.2 = ::1',
    '',
  ].join('\n');

  fs.writeFileSync(tempConfigPath, configContent, 'utf8');

  try {
    execSync(
      `openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout "${HTTPS_KEY_PATH}" -out "${HTTPS_CERT_PATH}" -config "${tempConfigPath}"`,
      { stdio: 'ignore' },
    );
    fs.chmodSync(HTTPS_KEY_PATH, 0o600);
    console.log(`[redirect] Generated self-signed cert at ${HTTPS_CERT_PATH}`);
  } finally {
    if (fs.existsSync(tempConfigPath)) {
      fs.unlinkSync(tempConfigPath);
    }
  }
}

function describeCertificate(certPath) {
  const cert = new crypto.X509Certificate(fs.readFileSync(certPath));
  const validTo = cert.validTo ? ` validTo="${cert.validTo}"` : '';
  return `subject="${cert.subject}" issuer="${cert.issuer}"${validTo}`;
}

function logCertificateUsage(label, keyPath, certPath) {
  console.log(`[redirect] ${label} key=${keyPath}`);
  console.log(`[redirect] ${label} cert=${certPath}`);
  console.log(`[redirect] ${label} ${describeCertificate(certPath)}`);
}

function parseSniCertificateEntries(rawSniCerts) {
  if (!rawSniCerts) {
    return [];
  }

  return rawSniCerts
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [servernameRaw, keyPathRaw, certPathRaw] = entry.split('|');
      const servername = String(servernameRaw || '').trim().toLowerCase();
      const keyPath = String(keyPathRaw || '').trim();
      const certPath = String(certPathRaw || '').trim();

      if (!servername || !keyPath || !certPath) {
        throw new Error(
          `Invalid HTTPS_SNI_CERTS entry: "${entry}". Expected format: domain|/path/to/key.pem|/path/to/cert.pem`,
        );
      }

      return { servername, keyPath, certPath };
    });
}

function buildSniSecureContextMap(rawSniCerts) {
  const entries = parseSniCertificateEntries(rawSniCerts);
  const secureContextMap = new Map();

  for (const entry of entries) {
    if (!fs.existsSync(entry.keyPath) || !fs.existsSync(entry.certPath)) {
      throw new Error(
        `HTTPS_SNI_CERTS entry for ${entry.servername} points to missing file(s): ${entry.keyPath}, ${entry.certPath}`,
      );
    }

    const secureContext = tls.createSecureContext({
      key: fs.readFileSync(entry.keyPath),
      cert: fs.readFileSync(entry.certPath),
    });

    logCertificateUsage(`SNI ${entry.servername}`, entry.keyPath, entry.certPath);
    secureContextMap.set(entry.servername, {
      secureContext,
      keyPath: entry.keyPath,
      certPath: entry.certPath,
    });
  }

  return secureContextMap;
}

function buildRedirectLocation(req) {
  if (!REDIRECT_PRESERVE_PATH) {
    return `${NORMALIZED_TARGET}/`;
  }
  const suffix = req.url || '/';
  return `${NORMALIZED_TARGET}${suffix.startsWith('/') ? suffix : `/${suffix}`}`;
}

function redirectHandler(req, res) {
  const requestHost = String(req.headers.host || '').split(':', 1)[0].toLowerCase();

  if (requestHost === NEWS_HOST) {
    const requestPath = new URL(req.url || '/', 'http://localhost').pathname;

    if (requestPath === NEWS_ATPROTO_DID_PATH) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.end(NEWS_ATPROTO_DID);
      return;
    }

    res.statusCode = 302;
    res.setHeader('Location', NEWS_REDIRECT_TARGET);
    res.setHeader('Cache-Control', 'no-store');
    res.end();
    return;
  }

  const location = buildRedirectLocation(req);
  res.statusCode = 302;
  res.setHeader('Location', location);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}

function listenWithDualStack(server, port, label) {
  const tryIpv4 = () => {
    server.listen({ port, host: '0.0.0.0' }, () => {
      console.log(`[redirect] ${label} listening on 0.0.0.0:${port} -> ${NORMALIZED_TARGET}`);
    });
  };

  server.once('error', (error) => {
    if (error.code === 'EAFNOSUPPORT') {
      tryIpv4();
      return;
    }
    throw error;
  });

  server.listen({ port, host: '::', ipv6Only: false }, () => {
    console.log(`[redirect] ${label} listening on [::]:${port} -> ${NORMALIZED_TARGET}`);
  });
}

function start() {
  if (!Number.isFinite(HTTP_PORT) || HTTP_PORT <= 0) {
    throw new Error(`Invalid HTTP_PORT: ${HTTP_PORT}`);
  }
  if (!Number.isFinite(HTTPS_PORT) || HTTPS_PORT <= 0) {
    throw new Error(`Invalid HTTPS_PORT: ${HTTPS_PORT}`);
  }

  ensureSelfSignedCert();

  const httpsOptions = {
    key: fs.readFileSync(HTTPS_KEY_PATH),
    cert: fs.readFileSync(HTTPS_CERT_PATH),
  };
  logCertificateUsage('default HTTPS', HTTPS_KEY_PATH, HTTPS_CERT_PATH);

  const sniSecureContextMap = buildSniSecureContextMap(HTTPS_SNI_CERTS);
  if (sniSecureContextMap.size > 0) {
    httpsOptions.SNICallback = (servername, callback) => {
      const normalizedServername = String(servername || '').trim().toLowerCase();
      const certificateEntry = sniSecureContextMap.get(normalizedServername);
      const secureContext = certificateEntry ? certificateEntry.secureContext : undefined;
      const certLabel = certificateEntry
        ? `${normalizedServername} (${certificateEntry.certPath})`
        : `default (${HTTPS_CERT_PATH})`;
      console.log(`[redirect] TLS SNI "${normalizedServername || '(empty)'}" using ${certLabel}`);

      if (callback) {
        callback(null, secureContext);
        return;
      }

      return secureContext;
    };
    console.log(
      `[redirect] Loaded SNI certs for: ${Array.from(sniSecureContextMap.keys()).join(', ')}`,
    );
  }

  listenWithDualStack(http.createServer(redirectHandler), HTTP_PORT, 'HTTP ');
  listenWithDualStack(https.createServer(httpsOptions, redirectHandler), HTTPS_PORT, 'HTTPS');
}

start();
