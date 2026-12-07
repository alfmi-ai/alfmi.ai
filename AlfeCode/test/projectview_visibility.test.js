const fs = require("fs");
const path = require("path");
const assert = require("node:assert/strict");
const { test } = require("node:test");

const projectViewDir = path.join(__dirname, "..", "public", "ProjectView");

test("the logged-out prompt can be hidden after logged-out access is allowed", () => {
    const css = fs.readFileSync(path.join(projectViewDir, "style.css"), "utf8");
    const html = fs.readFileSync(path.join(projectViewDir, "index.html"), "utf8");

    assert.match(css, /\.logged-out-state\[hidden\]\s*{\s*display:\s*none;/);
    assert.match(html, /style\.css\?v=projectview-hidden-state-1/);
});
