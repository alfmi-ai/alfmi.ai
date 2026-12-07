const fs = require('node:fs');
const path = require('node:path');
const { createManifest } = require('./ipfs-version-manifest');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist-ipfs');
const staticFiles = ['index.html', 'alfe_favicon_64x64.ico', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml'];

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const file of staticFiles) {
  fs.copyFileSync(path.join(root, file), path.join(output, file));
}
fs.cpSync(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true });
fs.writeFileSync(
  path.join(output, 'ipfs-version.json'),
  `${JSON.stringify(createManifest(output), null, 2)}\n`,
);

console.log(`IPFS-ready Alfmir splash written to ${path.relative(root, output)}`);
