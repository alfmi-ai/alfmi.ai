import fs from "fs";
import path from "path";
import { spawn } from "child_process";

function quoteBatchValue(value) {
  return `"${String(value).replace(/([\\"])/g, "\\$1")}"`;
}

export function getSftpConfig(env = process.env) {
  if (!env.SFTP_URL) throw new Error("SFTP_URL is not configured");
  const url = new URL(env.SFTP_URL);
  if (url.protocol !== "sftp:") throw new Error("SFTP_URL must use sftp://");
  if (!url.username) throw new Error("SFTP_URL must include a username");
  if (url.password) {
    throw new Error("SFTP_URL must not include a password; use SFTP_KEY_FILE_PATH authentication");
  }
  if (!env.SFTP_KEY_FILE_PATH) throw new Error("SFTP_KEY_FILE_PATH is not configured");

  const keyFilePath = path.resolve(env.SFTP_KEY_FILE_PATH);
  const remoteDirectory = path.posix.normalize(decodeURIComponent(url.pathname || "/"));
  const httpBaseUrl = String(
    env.FTP_HTTP_BASE_URL || `http://${url.hostname}${remoteDirectory}`
  ).replace(/\/+$/, "");
  const parsedHttpUrl = new URL(httpBaseUrl);
  if (!["http:", "https:"].includes(parsedHttpUrl.protocol)) {
    throw new Error("FTP_HTTP_BASE_URL must use http:// or https:// so eBay can retrieve images");
  }

  return {
    host: url.hostname,
    port: Number(url.port) || 22,
    user: decodeURIComponent(url.username),
    keyFilePath,
    remoteDirectory,
    httpBaseUrl
  };
}

function runSftp(config, commands, spawnImpl = spawn) {
  const args = [
    "-b", "-",
    "-i", config.keyFilePath,
    "-P", String(config.port),
    "-o", "BatchMode=yes",
    "-o", "IdentitiesOnly=yes",
    "-o", "StrictHostKeyChecking=accept-new",
    `${config.user}@${config.host}`
  ];

  return new Promise((resolve, reject) => {
    const child = spawnImpl("sftp", args, { stdio: ["pipe", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr += chunk.toString("utf8"); });
    child.once("error", reject);
    child.once("close", code => {
      if (code === 0) resolve();
      else reject(new Error(`SFTP upload failed (${code}): ${stderr.trim()}`));
    });
    child.stdin.end(`${commands.join("\n")}\n`);
  });
}

export async function uploadFilesToSftp(files, env = process.env, spawnImpl = spawn) {
  const config = getSftpConfig(env);
  await fs.promises.access(config.keyFilePath, fs.constants.R_OK);

  const commands = [];
  let currentDirectory = config.remoteDirectory.startsWith("/") ? "/" : "";
  for (const segment of config.remoteDirectory.split("/").filter(Boolean)) {
    currentDirectory = path.posix.join(currentDirectory, segment);
    commands.push(`-mkdir ${quoteBatchValue(currentDirectory)}`);
  }

  const urls = [];
  for (const filePath of files) {
    const remoteName = path.basename(filePath).replace(/[^a-zA-Z0-9._-]/g, "_");
    const remotePath = path.posix.join(config.remoteDirectory, remoteName);
    commands.push(`put ${quoteBatchValue(filePath)} ${quoteBatchValue(remotePath)}`);
    urls.push(`${config.httpBaseUrl}/${encodeURIComponent(remoteName)}`);
  }
  await runSftp(config, commands, spawnImpl);
  return urls;
}

export async function verifyImagesOverHttp(imageUrls, fetchImpl = fetch) {
  for (const imageUrl of imageUrls) {
    let response;
    try {
      response = await fetchImpl(imageUrl, { method: "GET", headers: { Range: "bytes=0-0" } });
    } catch (error) {
      throw new Error(`SFTP image is not reachable over HTTP: ${imageUrl} (${error.message})`);
    }
    if (!response.ok) {
      throw new Error(`SFTP image HTTP retrieval failed (${response.status}): ${imageUrl}`);
    }
    await response.body?.cancel?.();
  }
}
