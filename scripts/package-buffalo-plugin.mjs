#!/usr/bin/env node
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import {
  lstat,
  readdir,
  open,
  mkdir,
  writeFile,
  readFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const pluginRoot = fileURLToPath(
  new URL("../plugins/buffalo-discovery/", import.meta.url),
);
const sourceManifest = JSON.parse(
  await readFile(path.join(pluginRoot, "plugin.json"), "utf8"),
);
const sourceMcp = JSON.parse(
  await readFile(path.join(pluginRoot, "mcp.json"), "utf8"),
);
export const remoteURL = sourceMcp.mcpServers[sourceManifest.name].url;
export const packageFiles = Object.freeze([
  "README.md",
  "assets/icon.png",
  "assets/logo.png",
  "mcp.json",
  "plugin.json",
  "skills/buffalo-founder/SKILL.md",
  "skills/buffalo-founder/agents/openai.yaml",
  "skills/buffalo-seeker/SKILL.md",
  "skills/buffalo-seeker/agents/openai.yaml",
]);
/**
 * Claude Code reads these from the same folder (the public mirror's marketplace
 * and Claude's plugin directory install it), so they may sit here but never
 * enter the ChatGPT package.
 */
export const claudeOnlyFiles = Object.freeze([
  ".claude-plugin/plugin.json",
  ".mcp.json",
  "skills/buffalo-builder/SKILL.md",
]);
/** Each skill ships its SKILL.md and an agents/openai.yaml naming the one MCP dependency. */
export const packageSkills = Object.freeze(["buffalo-founder", "buffalo-seeker"]);
const maxFileBytes = 5 * 1024 * 1024;
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isJsonObject(value) {
  return (
    value !== null &&
    value !== undefined &&
    Object.getPrototypeOf(Object(value)) === Object.prototype
  );
}
/** @param {unknown} value @returns {value is string} */
function isString(value) {
  return value === String(value);
}
function keys(value, allowed, label) {
  assert(isJsonObject(value), `${label} must be an object`);
  for (const key of Object.keys(value))
    assert(allowed.includes(key), `${label}: unexpected field ${key}`);
}
function string(value, label, max = 4000) {
  assert(
    isString(value) &&
      value.trim() &&
      value.length <= max &&
      !/[\x00-\x08\x0b-\x1f\x7f]/.test(value),
    `${label}: invalid text`,
  );
}
function https(value, label) {
  string(value, label, 2048);
  const url = new URL(value);
  assert(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.search,
    `${label}: requires plain HTTPS URL without credentials`,
  );
}

/** PUBLIC_MCP_TOOLS, read from its TypeScript source: the tools `/mcp` registers. */
export async function readPublicMcpTools(
  source = new URL("../apps/web/app/mcp/serverCard.ts", import.meta.url),
) {
  const text = await readFile(source, "utf8");
  const list = /export const PUBLIC_MCP_TOOLS = \[([^\]]*)\]/.exec(text);
  assert(list, "serverCard.ts: PUBLIC_MCP_TOOLS array not found");
  return [...list[1].matchAll(/"([a-z_]+)"/g)].map((match) => match[1]);
}

/** Validate only this package's supported contract, offline; not an OpenAI review substitute. */
export async function validatePackage(
  root = pluginRoot,
  { submissionReady = false } = {},
) {
  root = path.resolve(root);
  const rootStat = await lstat(root);
  assert(
    rootStat.isDirectory() && !rootStat.isSymbolicLink(),
    "Plugin root must be a real directory",
  );
  const seen = [];
  async function walk(relative = "") {
    const entries = await readdir(path.join(root, relative), {
      withFileTypes: true,
    });
    for (const entry of entries.sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )) {
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      const stat = await lstat(path.join(root, name));
      assert(!stat.isSymbolicLink(), `Symlinks forbidden: ${name}`);
      if (stat.isDirectory()) {
        assert(
          [...packageFiles, ...claudeOnlyFiles].some((file) =>
            file.startsWith(`${name}/`),
          ),
          `Unexpected directory: ${name}`,
        );
        await walk(name);
      } else {
        assert(
          stat.isFile() && stat.nlink === 1,
          `Requires single-link regular file: ${name}`,
        );
        if (claudeOnlyFiles.includes(name)) continue;
        assert(packageFiles.includes(name), `Unexpected file: ${name}`);
        assert(
          stat.size > 0 && stat.size <= maxFileBytes,
          `Invalid file size: ${name}`,
        );
        seen.push(name);
      }
    }
  }
  await walk();
  assert(
    packageFiles.every((file) => seen.includes(file)),
    `Missing package file: ${packageFiles.filter((file) => !seen.includes(file)).join(", ")}`,
  );
  const files = [];
  for (const name of packageFiles) {
    const handle = await open(
      path.join(root, name),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const stat = await handle.stat();
      assert(
        stat.isFile() &&
          stat.nlink === 1 &&
          stat.size > 0 &&
          stat.size <= maxFileBytes,
        `Unsafe file: ${name}`,
      );
      const data = await handle.readFile();
      assert(data.length === stat.size, `File changed while reading: ${name}`);
      files.push({ name, data });
    } finally {
      await handle.close();
    }
  }
  const contents = (name) => files.find((file) => file.name === name).data;
  const manifest = JSON.parse(contents("plugin.json"));
  keys(
    manifest,
    [
      "$schema",
      "name",
      "version",
      "description",
      "author",
      "homepage",
      "license",
      "keywords",
      "extensions",
    ],
    "manifest",
  );
  assert(
    manifest.$schema ===
      "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    "Portable plugin schema required",
  );
  assert(/^[a-z][a-z0-9-]+$/.test(manifest.name), "Valid plugin name required");
  assert(
    /^\d+\.\d+\.\d+$/.test(manifest.version),
    "Explicit semantic version required",
  );
  string(manifest.description, "description");
  keys(manifest.author, ["name", "url"], "author");
  string(manifest.author.name, "author.name", 80);
  https(manifest.author.url, "author.url");
  https(manifest.homepage, "homepage");
  string(manifest.license, "license", 80);
  assert(
    Array.isArray(manifest.keywords) && manifest.keywords.length <= 20,
    "keywords must be a bounded array",
  );
  manifest.keywords.forEach((value) => string(value, "keyword", 120));
  keys(manifest.extensions, ["com.openai"], "extensions");
  const extension = manifest.extensions["com.openai"];
  keys(extension, ["interface", "review", "publication"], "OpenAI extension");
  const metadata = extension.interface;
  keys(
    metadata,
    [
      "displayName",
      "shortDescription",
      "longDescription",
      "developerName",
      "category",
      "capabilities",
      "websiteURL",
      "supportURL",
      "privacyPolicyURL",
      "termsOfServiceURL",
      "defaultPrompt",
      "brandColor",
      "composerIcon",
      "logo",
    ],
    "interface",
  );
  for (const name of ["displayName", "shortDescription"])
    string(metadata[name], name, 30);
  string(metadata.longDescription, "longDescription");
  string(metadata.developerName, "developerName", 80);
  string(metadata.category, "category", 80);
  assert(
    Array.isArray(metadata.capabilities) && metadata.capabilities.length <= 20,
    "capabilities must be a bounded array",
  );
  metadata.capabilities.forEach((value) => string(value, "capability", 120));
  assert(
    Array.isArray(metadata.defaultPrompt) &&
      metadata.defaultPrompt.length === 3,
    "Three useful starter prompts required",
  );
  metadata.defaultPrompt.forEach((value) => string(value, "defaultPrompt"));
  for (const field of ["websiteURL", "privacyPolicyURL", "termsOfServiceURL"])
    https(metadata[field], field);
  assert(
    metadata.websiteURL === manifest.homepage,
    "Website must match canonical homepage",
  );
  assert(
    metadata.privacyPolicyURL === `${manifest.homepage}/legal/privacy` &&
      metadata.termsOfServiceURL === `${manifest.homepage}/legal/terms`,
    "Use existing legal routes",
  );
  if (metadata.supportURL !== undefined)
    https(metadata.supportURL, "supportURL");
  assert(
    /^#[0-9a-f]{6}$/i.test(metadata.brandColor),
    "Use a six-digit hex brand color",
  );
  for (const [field, name] of [
    ["composerIcon", "assets/icon.png"],
    ["logo", "assets/logo.png"],
  ]) {
    assert(
      metadata[field] === `./${name}`,
      `${field}: expected packaged asset`,
    );
    const png = contents(name);
    assert(
      png.length > 24 &&
        png
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
        png.toString("ascii", 12, 16) === "IHDR",
      `${name}: PNG required`,
    );
    const width = png.readUInt32BE(16),
      height = png.readUInt32BE(20);
    assert(
      width === height && width >= 48 && width <= 4096,
      `${name}: square icon 48–4096px required`,
    );
  }
  const mcp = JSON.parse(contents("mcp.json"));
  keys(mcp, ["$schema", "mcpServers"], "MCP configuration");
  assert(
    mcp.$schema === "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    "Portable MCP schema required",
  );
  keys(mcp.mcpServers, [manifest.name], "MCP servers");
  const server = mcp.mcpServers[manifest.name];
  keys(server, ["type", "url", "extensions"], "remote server");
  keys(server.extensions, ["com.openai"], "remote server extensions");
  keys(server.extensions["com.openai"], ["auth"], "remote server OpenAI extension");
  const auth = server.extensions["com.openai"].auth;
  keys(
    auth,
    ["type", "authorizationUrl", "tokenUrl", "registrationUrl", "client"],
    "remote server auth",
  );
  assert(
    auth.type === "oauth",
    'Every call to /mcp needs an account (12/15), so auth.type must be "oauth"',
  );
  // OpenAI asks for these even when the server publishes discovery metadata
  // (developers.openai.com/plugins/deploy/submission, read 12/15). Each must be
  // the address /.well-known/oauth-authorization-server names.
  for (const [field, path] of [
    ["authorizationUrl", "/oauth/authorize"],
    ["tokenUrl", "/api/oauth/token"],
    ["registrationUrl", "/api/oauth/register"],
  ]) {
    assert(
      auth[field] === `https://buffaloprojects.com${path}`,
      `auth.${field} must be https://buffaloprojects.com${path}`,
    );
  }
  keys(auth.client, ["mode"], "remote server auth client");
  assert(auth.client.mode === "dcr", 'auth.client.mode must be "dcr": /api/oauth/register registers clients');
  assert(
    server.type === "streamable-http" && server.url === remoteURL,
    "Exactly one canonical streamable-http endpoint required",
  );
  const publicTools = await readPublicMcpTools();
  for (const name of packageSkills) {
    const skill = contents(`skills/${name}/SKILL.md`).toString("utf8");
    assert(
      new RegExp(`^---\\nname: ${name}\\ndescription: [^\\n]+\\n---\\n`).test(
        skill,
      ),
      "Valid skill name and description required",
    );
    for (const [, tool] of skill.matchAll(/`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)`/g))
      assert(
        publicTools.includes(tool),
        `${name}/SKILL.md names ${tool}, which the public MCP no longer has`,
      );
    const dependency = contents(`skills/${name}/agents/openai.yaml`).toString(
      "utf8",
    );
    assert(
      dependency.includes(`value: "${manifest.name}"`) &&
        dependency.includes('transport: "streamable_http"') &&
        dependency.includes(`url: "${remoteURL}"`),
      "Skill MCP dependency must match package",
    );
  }
  keys(
    extension.review,
    ["commerce", "test_cases", "demo_recording_url"],
    "review",
  );
  assert(
    extension.review.commerce === false,
    "Public discovery has no commerce",
  );
  keys(extension.review.test_cases, ["positive", "negative"], "test cases");
  for (const [type, count] of [
    ["positive", 5],
    ["negative", 3],
  ]) {
    const cases = extension.review.test_cases[type];
    assert(
      Array.isArray(cases) && cases.length === count,
      `Exactly ${count} ${type} host cases required`,
    );
    for (const item of cases) {
      keys(
        item,
        ["description", "prompt", "tools_triggered", "expected_behavior"],
        `${type} case`,
      );
      for (const field of [
        "description",
        "prompt",
        "tools_triggered",
        "expected_behavior",
      ])
        string(item[field], `${type}.${field}`);
    }
  }
  keys(extension.publication, ["countries", "release_notes"], "publication");
  assert(
    Array.isArray(extension.publication.countries) &&
      extension.publication.countries.length > 0 &&
      extension.publication.countries.every((code) =>
        /^[A-Z]{2}$/.test(String(code)),
      ),
    "publication.countries must list ISO 3166-1 alpha-2 codes",
  );
  string(extension.publication.release_notes, "release_notes");
  if (extension.review.demo_recording_url !== undefined)
    https(extension.review.demo_recording_url, "demo_recording_url");
  const submissionBlockers = [];
  if (!metadata.supportURL)
    submissionBlockers.push(
      "Owner-approved existing HTTPS support page is missing (supportURL).",
    );
  if (!extension.review.demo_recording_url)
    submissionBlockers.push(
      "Real host acceptance video URL is missing (review.demo_recording_url).",
    );
  if (submissionReady)
    assert(
      submissionBlockers.length === 0,
      `Submission metadata incomplete: ${submissionBlockers.join(" ")}`,
    );
  return { files, manifest, submissionBlockers };
}

export function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** ZIP STORE, fixed 1980-01-01 timestamp, UTF-8 names, fixed Unix permissions. */
export function createZip(files) {
  assert(
    files.length === packageFiles.length &&
      packageFiles.every(
        (name) => files.filter((file) => file.name === name).length === 1,
      ),
    "ZIP requires exactly the allowlisted files",
  );
  const locals = [],
    central = [];
  let offset = 0;
  for (const { name, data } of [...files].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )) {
    assert(
      Buffer.isBuffer(data) && data.length > 0 && data.length <= maxFileBytes,
      `Invalid archive data: ${name}`,
    );
    const encoded = Buffer.from(name),
      checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(33, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(encoded.length, 26);
    locals.push(local, encoded, data);
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(0x0314, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt16LE(0x800, 8);
    header.writeUInt16LE(33, 14);
    header.writeUInt32LE(checksum, 16);
    header.writeUInt32LE(data.length, 20);
    header.writeUInt32LE(data.length, 24);
    header.writeUInt16LE(encoded.length, 28);
    header.writeUInt32LE((0o100644 * 65536) >>> 0, 38);
    header.writeUInt32LE(offset, 42);
    central.push(header, encoded);
    offset += local.length + encoded.length + data.length;
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

async function main(args) {
  const workspace = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert(
    process.versions.node === workspace.engines.node,
    `Use pinned Node ${workspace.engines.node}`,
  );
  let check = false,
    submissionReady = false,
    output;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--check") check = true;
    else if (args[index] === "--submission-ready") submissionReady = true;
    else if (args[index] === "--out") {
      assert(
        !output && args[index + 1] && !args[index + 1].startsWith("--"),
        "--out requires one path",
      );
      output = path.resolve(args[++index]);
    } else throw new Error(`Unknown argument: ${args[index]}`);
  }
  assert(!check || !output, "--check cannot be combined with --out");
  const result = await validatePackage(pluginRoot, { submissionReady });
  const zip = createZip(result.files),
    sha256 = createHash("sha256").update(zip).digest("hex");
  if (!check) {
    output ??= fileURLToPath(
      new URL(
        `../artifacts/plugins/${result.manifest.name}-${result.manifest.version}-${sha256.slice(0, 12)}.zip`,
        import.meta.url,
      ),
    );
    assert(output.endsWith(".zip"), "Output must have .zip extension");
    assert(
      path.relative(pluginRoot, output).startsWith(`..${path.sep}`),
      "Keep artifacts outside plugin source",
    );
    await mkdir(path.dirname(output), { recursive: true });
    try {
      await writeFile(output, zip, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      assert(
        (await lstat(output)).isFile() &&
          !(await lstat(output)).isSymbolicLink(),
        "Existing output must be a regular file",
      );
      assert(
        (await readFile(output)).equals(zip),
        "Output exists with different content; choose a new --out path",
      );
    }
  }
  console.log(
    JSON.stringify(
      {
        status: "prepared",
        files: result.files.map((file) => file.name),
        bytes: zip.length,
        sha256,
        output: output ?? null,
        submissionBlockers: result.submissionBlockers,
        hostAcceptance: "not run by package validation",
      },
      null,
      2,
    ),
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
