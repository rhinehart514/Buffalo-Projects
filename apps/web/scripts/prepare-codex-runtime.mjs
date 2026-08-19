import { createReadStream, createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { pipeline } from "node:stream/promises";
import { createGzip, constants } from "node:zlib";

const targetByPlatform = {
  "linux-x64": ["@openai/codex-linux-x64", "x86_64-unknown-linux-musl"],
  "linux-arm64": ["@openai/codex-linux-arm64", "aarch64-unknown-linux-musl"],
  "darwin-x64": ["@openai/codex-darwin-x64", "x86_64-apple-darwin"],
  "darwin-arm64": ["@openai/codex-darwin-arm64", "aarch64-apple-darwin"],
};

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
const binaryPath = path.join(
  path.dirname(platformPackagePath),
  "vendor",
  target[1],
  "bin",
  "codex",
);
const outputDirectory = path.join(process.cwd(), ".codex-runtime");
const outputPath = path.join(outputDirectory, "codex.gz");

await mkdir(outputDirectory, { recursive: true });
await pipeline(
  createReadStream(binaryPath),
  createGzip({ level: constants.Z_BEST_COMPRESSION }),
  createWriteStream(outputPath),
);
