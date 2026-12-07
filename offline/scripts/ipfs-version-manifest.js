const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function gitRevision() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: path.resolve(__dirname, '..', '..'),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function createManifest(outputDirectory) {
  const files = listFiles(outputDirectory).map((relativePath) => {
    const data = fs.readFileSync(path.join(outputDirectory, relativePath));
    return {
      path: relativePath,
      bytes: data.length,
      sha256: crypto.createHash('sha256').update(data).digest('hex'),
    };
  });

  return {
    project: 'alfmi.ai-offline-splash',
    domainName: 'alfmi.ai',
    source: 'https://github.com/alfmi-ai/alfmi.ai',
    gitRevision: gitRevision(),
    files,
  };
}

function listFiles(directory, prefix = '') {
  return fs.readdirSync(path.join(directory, prefix), { withFileTypes: true })
    .flatMap((entry) => {
      const relativePath = path.posix.join(prefix, entry.name);
      return entry.isDirectory() ? listFiles(directory, relativePath) : [relativePath];
    })
    .filter((relativePath) => relativePath !== 'ipfs-version.json')
    .sort();
}

module.exports = { createManifest };
