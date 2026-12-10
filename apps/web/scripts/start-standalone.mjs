/* global console, process */

import {
  copyFile,
  cp,
  mkdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// `--prepare` (run at the end of the build) copies public/ and the static
// chunks next to the standalone server once. Without it every cold start
// copied ~25 MB onto Cloud Run's RAM-backed disk before serving.
const prepareOnly = process.argv.includes("--prepare");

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

const preparedMarker = path.join(runtimeDistRoot, ".standalone-prepared");
const inProcessServer = path.join(serverRoot, "server.cjs");

if (prepareOnly || !(await isFile(preparedMarker))) {
  await mkdir(runtimeDistRoot, { recursive: true });
  await cp(publicSource, path.join(serverRoot, "public"), {
    recursive: true,
    force: true,
  });
  await cp(staticSource, path.join(runtimeDistRoot, "static"), {
    recursive: true,
    force: true,
  });
  // Next emits server.js as ESM on some builds (CI, App Hosting) and as
  // CommonJS on others. Under this "type": "module" package a CommonJS
  // server.js only loads under a .cjs name; an ESM one loads as it is.
  const source = await readFile(serverPath, "utf8");
  if (/^\s*import\s/mu.test(source)) {
    await rm(inProcessServer, { force: true });
  } else {
    await copyFile(serverPath, inProcessServer);
  }
  await writeFile(preparedMarker, new Date().toISOString());
}

if (prepareOnly) {
  console.log(`Standalone server prepared at ${serverRoot}`);
} else {
  // Run the server in this process rather than a child: one Node runtime on
  // the instance instead of two. server.js changes into its own directory
  // and handles SIGTERM itself.
  process.chdir(serverRoot);
  const entry = (await isFile(inProcessServer)) ? inProcessServer : serverPath;
  await import(pathToFileURL(entry).href);
}
