import assert from "node:assert/strict";
import https from "node:https";
import test from "node:test";

import {
  applyKatCaTrust,
  getKatCaPath,
  getKatChatConfig,
  getKatTlsConfig,
  isKatTlsInsecure
} from "../src/chatProviderConfig.js";

test("KAT chat credentials take priority over legacy credentials", () => {
  assert.deepEqual(getKatChatConfig({
    KAT_API_KEY: "kat-key",
    KAT_BASE_URL: "http://kat/v1",
    OPENROUTER_API_KEY: "legacy-key",
    OPENAI_BASE_URL: "http://legacy/v1"
  }), {
    apiKey: "kat-key",
    baseURL: "http://kat/v1"
  });
});

test("legacy chat credentials remain supported", () => {
  assert.deepEqual(getKatChatConfig({
    OPENROUTER_API_KEY: "legacy-key",
    OPENAI_BASE_URL: "http://legacy/v1"
  }), {
    apiKey: "legacy-key",
    baseURL: "http://legacy/v1"
  });
});

test("missing optional chat base URL remains undefined", () => {
  assert.deepEqual(getKatChatConfig({ KAT_API_KEY: "kat-key" }), {
    apiKey: "kat-key",
    baseURL: undefined
  });
});

test("KAT CA path prefers KAT_CA_CERT and falls back to NODE_EXTRA_CA_CERTS", () => {
  assert.equal(
    getKatCaPath({
      KAT_CA_CERT: "/tmp/kat.pem",
      NODE_EXTRA_CA_CERTS: "/tmp/node.pem"
    }),
    "/tmp/kat.pem"
  );
  assert.equal(
    getKatCaPath({ NODE_EXTRA_CA_CERTS: "/tmp/node.pem" }),
    "/tmp/node.pem"
  );
  assert.equal(getKatCaPath({}), "");
});

test("KAT TLS config is empty when no CA is configured", () => {
  assert.deepEqual(getKatTlsConfig({}), { caPath: "", ca: null, agent: null });
});

test("KAT insecure flag accepts common truthy values", () => {
  for (const value of ["1", "true", "TRUE", "yes", "on"]) {
    assert.equal(isKatTlsInsecure({ KAT_TLS_INSECURE: value }), true);
  }
  for (const value of ["", "0", "false", "no", "off"]) {
    assert.equal(isKatTlsInsecure({ KAT_TLS_INSECURE: value }), false);
  }
  assert.equal(isKatTlsInsecure({}), false);
});

test("KAT_TLS_INSECURE builds an agent that accepts expired certificates", () => {
  const config = getKatTlsConfig({ KAT_TLS_INSECURE: "1" });
  assert.equal(config.caPath, "");
  assert.equal(config.ca, null);
  assert.ok(config.agent instanceof https.Agent);
  assert.equal(config.agent.options.rejectUnauthorized, false);
});

test("KAT_TLS_INSECURE takes precedence over KAT_CA_CERT", () => {
  const config = getKatTlsConfig({
    KAT_CA_CERT: "/does/not/need/to/exist.pem",
    KAT_TLS_INSECURE: "true"
  });
  assert.ok(config.agent instanceof https.Agent);
  assert.equal(config.agent.options.rejectUnauthorized, false);
});

test("KAT CA trust is skipped when TLS is insecure", () => {
  assert.equal(
    applyKatCaTrust({ KAT_CA_CERT: "/tmp/kat.pem", KAT_TLS_INSECURE: "1" }),
    ""
  );
});
