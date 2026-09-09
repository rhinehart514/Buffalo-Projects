import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { createRequire } from "node:module";
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { constants, createGzip } from "node:zlib";

const targetByPlatform = {
  "linux-x64": ["@openai/codex-linux-x64", "x86_64-unknown-linux-musl"],
  "linux-arm64": ["@openai/codex-linux-arm64", "aarch64-unknown-linux-musl"],
  "darwin-x64": ["@openai/codex-darwin-x64", "x86_64-apple-darwin"],
  "darwin-arm64": ["@openai/codex-darwin-arm64", "aarch64-apple-darwin"],
};
const ARCHIVE_SCHEMA_VERSION = 1;
const GZIP_LEVEL = constants.Z_BEST_COMPRESSION;

async function hashFile(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

async function packageIdentity(packagePath) {
  const packageJson = JSON.parse(await readFile(packagePath, "utf8"));
  return { name: packageJson.name, version: packageJson.version };
}

export async function prepareCodexRuntime({
  binaryPath,
  outputDirectory,
  codexPackage,
  platformPackage,
  platform,
  architecture,
  targetTriple,
}) {
  const archivePath = path.join(outputDirectory, "codex.gz");
  const metadataPath = path.join(outputDirectory, "codex.gz.meta.json");
  await mkdir(outputDirectory, { recursive: true });

  const binarySha256 = await hashFile(binaryPath);
  const identity = {
    architecture,
    binarySha256,
    codexPackage,
    gzip: { algorithm: "gzip", level: GZIP_LEVEL },
    platform,
    platformPackage,
    targetTriple,
  };

  let metadata;
  try {
    metadata = JSON.parse(await readFile(metadataPath, "utf8"));
  } catch {
    metadata = null;
  }
  if (
    metadata?.schemaVersion === ARCHIVE_SCHEMA_VERSION &&
    metadata.archiveSha256 &&
    JSON.stringify(metadata.identity) === JSON.stringify(identity)
  ) {
    try {
      const archiveSha256 = await hashFile(archivePath);
      const currentBinarySha256 = await hashFile(binaryPath);
      if (
        archiveSha256 === metadata.archiveSha256 &&
        currentBinarySha256 === binarySha256
      ) {
        return { archivePath, metadataPath, identity, reused: true };
      }
    } catch {
      // A missing or unreadable archive is rebuilt below.
    }
  }

  const temporaryDirectory = await mkdtemp(
    path.join(outputDirectory, ".codex-runtime-"),
  );
  const temporaryArchivePath = path.join(temporaryDirectory, "codex.gz");
  const temporaryMetadataPath = path.join(
    temporaryDirectory,
    "codex.gz.meta.json",
  );
  try {
    await pipeline(
      createReadStream(binaryPath),
      createGzip({ level: GZIP_LEVEL }),
      createWriteStream(temporaryArchivePath),
    );
    if ((await hashFile(binaryPath)) !== binarySha256) {
      throw new Error(
        "Codex binary changed while creating its archive; retry.",
      );
    }

    const archiveSha256 = await hashFile(temporaryArchivePath);
    await writeFile(
      temporaryMetadataPath,
      `${JSON.stringify(
        {
          archiveSha256,
          identity,
          schemaVersion: ARCHIVE_SCHEMA_VERSION,
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    await rename(temporaryArchivePath, archivePath);
    await rename(temporaryMetadataPath, metadataPath);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }

  return { archivePath, metadataPath, identity, reused: false };
}

async function resolveRuntime() {
  const target = targetByPlatform[`${process.platform}-${process.arch}`];
  if (!target) {
    throw new Error(
      `Unsupported Codex build platform: ${process.platform}-${process.arch}`,
    );
  }

  const require = createRequire(import.meta.url);
  const codexPackagePath = require.resolve("@openai/codex/package.json");
  const codexRequire = createRequire(codexPackagePath);
  const platformPackagePath = codexRequire.resolve(`${target[0]}/package.json`);
  return {
    binaryPath: path.join(
      path.dirname(platformPackagePath),
      "vendor",
      target[1],
      "bin",
      "codex",
    ),
    codexPackage: await packageIdentity(codexPackagePath),
    platformPackage: await packageIdentity(platformPackagePath),
    platform: process.platform,
    architecture: process.arch,
    targetTriple: target[1],
  };
}

async function main() {
  const result = await prepareCodexRuntime({
    ...(await resolveRuntime()),
    outputDirectory: path.join(process.cwd(), ".codex-runtime"),
  });
  console.log(
    `${result.reused ? "Reused" : "Prepared"} Codex runtime archive: ${result.archivePath}`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
