import { readFile, writeFile } from "node:fs/promises";

function quoteEnvValue(value) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * Replace an active variable in a dotenv file, or append it when it is absent.
 * Commented examples are intentionally left untouched.
 */
export async function updateEnvVariable(filePath, name, value) {
  let contents = "";
  try {
    contents = await readFile(filePath, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const assignment = `${name}=${quoteEnvValue(value)}`;
  const linePattern = new RegExp(`^${name}=.*$`, "m");
  if (linePattern.test(contents)) {
    contents = contents.replace(linePattern, assignment);
  } else {
    if (contents && !contents.endsWith("\n")) contents += "\n";
    if (name === "EBAY_OAUTH_TOKEN") {
      contents += "# User token Expires every 2 hours:\n#EBAY_OAUTH_TOKEN=\"\"\n";
    }
    contents += `${assignment}\n`;
  }

  await writeFile(filePath, contents, { encoding: "utf8", mode: 0o600 });
}
