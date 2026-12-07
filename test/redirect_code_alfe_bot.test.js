const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const serverPath = path.join(__dirname, '..', 'redirect_code_alfe_bot.js');

function request(port, requestPath, host, transport = http) {
  return new Promise((resolve, reject) => {
    const req = transport.get({
      port,
      path: requestPath,
      headers: { Host: host },
      rejectUnauthorized: false,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
  });
}

test('news.lochner.tech serves its AT Protocol DID and redirects other paths', async (t) => {
  const httpPort = 23000 + Math.floor(Math.random() * 1000);
  const httpsPort = httpPort + 1000;
  const certificateDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'alfmir-redirect-test-'));
  const server = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      HTTP_PORT: String(httpPort),
      HTTPS_PORT: String(httpsPort),
      HTTPS_KEY_PATH: path.join(certificateDirectory, 'key.pem'),
      HTTPS_CERT_PATH: path.join(certificateDirectory, 'cert.pem'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(() => {
    server.kill('SIGTERM');
    fs.rmSync(certificateDirectory, { recursive: true, force: true });
  });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('redirect server did not start')), 5000);
    server.stdout.on('data', (chunk) => {
      if (chunk.toString().includes(`HTTP  listening on [::]:${httpPort}`)) {
        clearTimeout(timeout);
        resolve();
      }
    });
    server.once('exit', (code) => reject(new Error(`redirect server exited with ${code}`)));
  });

  const didResponse = await request(
    httpPort,
    '/.well-known/atproto-did',
    'news.lochner.tech',
  );
  assert.equal(didResponse.statusCode, 200);
  assert.equal(didResponse.headers['content-type'], 'text/plain; charset=utf-8');
  assert.equal(didResponse.body, 'did:plc:ikc5s5ebbhbxqu5jmulny7wp');

  const redirectResponse = await request(httpPort, '/articles/123', 'news.lochner.tech');
  assert.equal(redirectResponse.statusCode, 302);
  assert.equal(redirectResponse.headers.location, 'https://lemmy.lochner.tech');

  const httpsRedirectResponse = await request(
    httpsPort,
    '/',
    'news.lochner.tech',
    https,
  );
  assert.equal(httpsRedirectResponse.statusCode, 302);
  assert.equal(httpsRedirectResponse.headers.location, 'https://lemmy.lochner.tech');
});
