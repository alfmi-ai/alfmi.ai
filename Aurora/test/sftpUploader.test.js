import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { getSftpConfig, verifyImagesOverHttp } from "../src/sftpUploader.js";

test("getSftpConfig parses an SFTP destination and key file", () => {
  const config = getSftpConfig({
    SFTP_URL: "sftp://image%20user@sftp.example.com:2222/ebay-images",
    SFTP_KEY_FILE_PATH: "./keys/images.pem",
    FTP_HTTP_BASE_URL: "https://images.example.com/ebay-images/"
  });
  assert.equal(config.host, "sftp.example.com");
  assert.equal(config.port, 2222);
  assert.equal(config.user, "image user");
  assert.equal(config.keyFilePath, path.resolve("./keys/images.pem"));
  assert.equal(config.remoteDirectory, "/ebay-images");
  assert.equal(config.httpBaseUrl, "https://images.example.com/ebay-images");
});

test("getSftpConfig defaults to port 22 and derives the public HTTP URL", () => {
  const config = getSftpConfig({
    SFTP_URL: "sftp://user@203.0.113.45/listing-images",
    SFTP_KEY_FILE_PATH: "/run/secrets/images.pem"
  });
  assert.equal(config.port, 22);
  assert.equal(config.httpBaseUrl, "http://203.0.113.45/listing-images");
});

test("getSftpConfig keeps a non-chrooted upload path separate from its public URL", () => {
  const config = getSftpConfig({
    SFTP_URL: "sftp://user@your-sftp-host.example/home/uploads/ebay-images",
    SFTP_KEY_FILE_PATH: "/home/your-user/.ssh/id_ed25519",
    FTP_HTTP_BASE_URL: "http://your-sftp-host.example/listing-images"
  });
  assert.equal(config.remoteDirectory, "/home/uploads/ebay-images");
  assert.equal(config.httpBaseUrl, "http://your-sftp-host.example/listing-images");
});

test("getSftpConfig requires key authentication", () => {
  assert.throws(() => getSftpConfig({
    SFTP_URL: "sftp://user:pass@localhost/images",
    SFTP_KEY_FILE_PATH: "/tmp/key.pem"
  }), /must not include a password/);
  assert.throws(() => getSftpConfig({ SFTP_URL: "sftp://user@localhost/images" }), /KEY_FILE_PATH/);
});

test("getSftpConfig rejects a non-HTTP public retrieval URL", () => {
  assert.throws(() => getSftpConfig({
    SFTP_URL: "sftp://user@localhost/images",
    SFTP_KEY_FILE_PATH: "/tmp/key.pem",
    FTP_HTTP_BASE_URL: "sftp://localhost/images"
  }), /must use http:\/\//);
});

test("verifyImagesOverHttp retrieves each uploaded image by HTTP", async () => {
  const calls = [];
  await verifyImagesOverHttp(["http://203.0.113.45/images/front.png"], async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 206, body: { cancel: async () => {} } };
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers.Range, "bytes=0-0");
});

test("verifyImagesOverHttp fails before eBay receives an inaccessible URL", async () => {
  await assert.rejects(
    verifyImagesOverHttp(["http://203.0.113.45/missing.png"], async () => ({ ok: false, status: 404 })),
    /HTTP retrieval failed \(404\)/
  );
});
