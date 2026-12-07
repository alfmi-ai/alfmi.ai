const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("node:assert/strict");
const { afterEach, beforeEach, describe, test } = require("node:test");

const { loadEnvironment } = require("../executable/load_environment");

describe("loadEnvironment", () => {
    let root;
    let serverDir;

    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), "alfecode-env-"));
        serverDir = path.join(root, "AlfeCode", "executable");
        fs.mkdirSync(serverDir, { recursive: true });
    });

    afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

    test("AlfeCode .env wins over the repository .env", () => {
        fs.writeFileSync(path.join(root, ".env"), "PROJECTVIEW_ALLOW_LOGGED_OUT=false\n");
        fs.writeFileSync(path.join(root, "AlfeCode", ".env"), "PROJECTVIEW_ALLOW_LOGGED_OUT=true\n");
        const environment = {};

        loadEnvironment({ cwd: root, serverDir, environment });

        assert.equal(environment.PROJECTVIEW_ALLOW_LOGGED_OUT, "true");
    });

    test("an explicitly exported value wins over dotenv files", () => {
        fs.writeFileSync(path.join(root, "AlfeCode", ".env"), "PROJECTVIEW_ALLOW_LOGGED_OUT=true\n");
        const environment = { PROJECTVIEW_ALLOW_LOGGED_OUT: "false" };

        loadEnvironment({ cwd: root, serverDir, environment });

        assert.equal(environment.PROJECTVIEW_ALLOW_LOGGED_OUT, "false");
    });
});
