import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { updateEnvVariable } from "../src/envFile.js";

test("updateEnvVariable preserves the comment and stores a quoted token", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "aurora-env-"));
  const envPath = path.join(directory, ".env");
  try {
    await writeFile(envPath, '# User token Expires every 2 hours:\n#EBAY_OAUTH_TOKEN=""\nEBAY_OAUTH_TOKEN="old"\nOTHER=value\n');
    await updateEnvVariable(envPath, "EBAY_OAUTH_TOKEN", 'v^1.1#token"value');
    assert.equal(
      await readFile(envPath, "utf8"),
      '# User token Expires every 2 hours:\n#EBAY_OAUTH_TOKEN=""\nEBAY_OAUTH_TOKEN="v^1.1#token\\"value"\nOTHER=value\n'
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("updateEnvVariable creates a documented token entry when the file is absent", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "aurora-env-"));
  const envPath = path.join(directory, ".env");
  try {
    await updateEnvVariable(envPath, "EBAY_OAUTH_TOKEN", "new-token");
    assert.equal(
      await readFile(envPath, "utf8"),
      '# User token Expires every 2 hours:\n#EBAY_OAUTH_TOKEN=""\nEBAY_OAUTH_TOKEN="new-token"\n'
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
