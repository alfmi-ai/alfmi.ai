#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist-ipfs');
const publicDir = path.join(root, 'public');
const apiBase = (process.env.AURORA_IPFS_API_BASE || 'https://chat-api.alfmir.net').replace(/\/+$/, '');
const databaseMode = 'backend-api';
const routes = (process.env.AURORA_IPFS_ROUTES || '/,/chat,/code')
  .split(',')
  .map((route) => route.trim())
  .filter(Boolean);

function rm(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function mkdir(target) {
  fs.mkdirSync(target, { recursive: true });
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  mkdir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const source = path.join(src, entry.name);
    const destination = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(source, destination);
    else if (entry.isFile()) fs.copyFileSync(source, destination);
  }
}

function fileForRoute(route) {
  const clean = route.split('?')[0].replace(/^\/+|\/+$/g, '');
  if (!clean) return path.join(out, 'index.html');
  return path.join(out, clean, 'index.html');
}

function injectRuntime(html) {
  const runtime = `<script>window.AURORA_API_BASE=${JSON.stringify(apiBase)};</script><script src="/ipfs-runtime.js"></script>`;
  let nextHtml = html.replace(
    '<script src="/aurora-config.js"></script>',
    `<script src="${apiBase}/aurora-config.js"></script>`
  );
  if (nextHtml.includes('/ipfs-runtime.js')) return nextHtml;
  if (nextHtml.includes(`<script src="${apiBase}/aurora-config.js"></script>`)) {
    return nextHtml.replace(`<script src="${apiBase}/aurora-config.js"></script>`, `${runtime}\n<script src="${apiBase}/aurora-config.js"></script>`);
  }
  if (nextHtml.includes('</head>')) return nextHtml.replace('</head>', `${runtime}</head>`);
  return runtime + nextHtml;
}

rm(out);
mkdir(out);
copyDir(publicDir, out);

const shell = injectRuntime(fs.readFileSync(path.join(publicDir, 'aurora.html'), 'utf8'));
for (const route of routes) {
  const file = fileForRoute(route);
  mkdir(path.dirname(file));
  fs.writeFileSync(file, shell);
  console.log(`exported ${route} -> ${path.relative(root, file)}`);
}
fs.writeFileSync(path.join(out, '404.html'), shell);
fs.writeFileSync(path.join(out, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
fs.writeFileSync(
  path.join(out, 'IPFS_DEPLOY.json'),
  JSON.stringify({
    app: 'Aurora',
    apiBase,
    routes,
    databaseMode,
    databaseNote: 'The IPFS frontend never connects directly to the database. It sends browser requests to apiBase; the Aurora backend at apiBase owns the database connection.',
    createdAt: new Date().toISOString()
  }, null, 2)
);
fs.writeFileSync(
  path.join(out, 'IPFS_BACKEND.md'),
  `# Aurora IPFS backend connection\n\nThis IPFS bundle is only the static Aurora browser shell. It does not contain database credentials and does not open a direct database connection.\n\nBrowser requests are rewritten to: ${apiBase}\n\nThe Aurora backend running at that origin must be configured with AWS_DB_URL or the AWS_DB_* variables, and it is the only component that talks to PostgreSQL/Aurora/RDS.\n`
);
