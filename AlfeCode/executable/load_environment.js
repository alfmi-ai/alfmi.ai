const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

function loadEnvironment({
    cwd = process.cwd(),
    serverDir = __dirname,
    environment = process.env,
} = {}) {
    // Keep values explicitly exported by the launcher, but prefer AlfeCode's
    // own .env over a repository-level .env when the server starts from the
    // repository root.
    const exportedKeys = new Set(Object.keys(environment));
    const candidates = [
        environment.ALFECODE_DOTENV_PATH,
        path.resolve(serverDir, "..", ".env"),
        path.resolve(cwd, ".env"),
        path.resolve(serverDir, "..", "..", ".env"),
    ].filter(Boolean);
    const loadedPaths = new Set();

    candidates.forEach((candidate) => {
        const resolvedCandidate = path.resolve(candidate);
        if (loadedPaths.has(resolvedCandidate) || !fs.existsSync(resolvedCandidate)) {
            return;
        }
        loadedPaths.add(resolvedCandidate);

        const parsed = dotenv.parse(fs.readFileSync(resolvedCandidate));
        Object.entries(parsed).forEach(([key, value]) => {
            if (!exportedKeys.has(key) && environment[key] === undefined) {
                environment[key] = value;
            }
        });
    });

    return candidates.map((candidate) => path.resolve(candidate));
}

module.exports = { loadEnvironment };
