/* global console, process */

import { cp, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const distDir = process.env.NEXT_DIST_DIR || ".next";
const distRoot = path.resolve(webRoot, distDir);
const standaloneRoot = path.join(distRoot, "standalone");

function within(parent, child) {
  const relative = path.relative(parent, child);
  return (
    relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

if (!within(webRoot, distRoot)) {
  throw new Error(`NEXT_DIST_DIR must resolve inside ${webRoot}`);
}

async function isFile(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

const serverCandidates = [
  path.join(standaloneRoot, "apps", "web", "server.js"),
  path.join(standaloneRoot, "server.js"),
];
let serverPath;
for (const candidate of serverCandidates) {
  if (await isFile(candidate)) {
    serverPath = candidate;
    break;
  }
}

if (!serverPath) {
  throw new Error(
    `Standalone server not found under ${standaloneRoot}. Run the production build first.`,
  );
}

const serverRoot = path.dirname(serverPath);
const runtimeDistRoot = path.join(serverRoot, distDir);
const publicSource = path.join(webRoot, "public");
const staticSource = path.join(distRoot, "static");

await mkdir(runtimeDistRoot, { recursive: true });
await cp(publicSource, path.join(serverRoot, "public"), {
  recursive: true,
  force: true,
});
await cp(staticSource, path.join(runtimeDistRoot, "static"), {
  recursive: true,
  force: true,
});

const child = spawn(process.execPath, [serverPath], {
  cwd: serverRoot,
  env: process.env,
  stdio: "inherit",
});

const forwardSignal = (signal) => child.kill(signal);
process.once("SIGINT", () => forwardSignal("SIGINT"));
process.once("SIGTERM", () => forwardSignal("SIGTERM"));

child.once("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});
child.once("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exitCode = code ?? 1;
});
