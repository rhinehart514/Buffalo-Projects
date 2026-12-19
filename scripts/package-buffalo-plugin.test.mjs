import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  cp,
  rm,
  readFile,
  writeFile,
  symlink,
  link,
  unlink,
  mkdir,
  utimes,
  chmod,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  validatePackage,
  createZip,
  crc32,
  claudeOnlyFiles,
  packageFiles,
  pluginRoot,
  readPublicMcpTools,
  remoteURL,
} from "./package-buffalo-plugin.mjs";

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "buffalo-plugin-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = path.join(directory, "plugin");
  await cp(pluginRoot, root, { recursive: true });
  return { directory, root };
}
async function editJson(root, name, edit) {
  const file = path.join(root, name),
    data = JSON.parse(await readFile(file, "utf8"));
  edit(data);
  await writeFile(file, JSON.stringify(data));
}

test("prepared package declares one public connection and exactly eight meaningful host cases", async () => {
  const result = await validatePackage();
  assert.deepEqual(
    result.files.map((file) => file.name),
    packageFiles,
  );
  assert.equal(
    JSON.parse(result.files.find((file) => file.name === "mcp.json").data)
      .mcpServers["buffalo-discovery"].url,
    remoteURL,
  );
  const review = result.manifest.extensions["com.openai"].review.test_cases;
  assert.equal(review.positive.length, 5);
  assert.equal(review.negative.length, 3);
  assert.ok(
    review.positive.some((item) =>
      item.tools_triggered.includes("list_job_sources"),
    ),
  );
  assert.ok(
    review.positive.some((item) =>
      item.tools_triggered.includes("show_buffalo_opportunities"),
    ),
  );
  assert.equal(
    new Set([...review.positive, ...review.negative].map((item) => item.prompt))
      .size,
    8,
  );
  assert.ok(review.negative.every((item) => item.tools_triggered === "none"));
  // The founder skill ships and one host case exercises it.
  assert.ok(packageFiles.includes("skills/buffalo-founder/SKILL.md"));
  assert.ok(
    review.positive.some((item) =>
      item.tools_triggered.includes("search_funding"),
    ),
  );
  assert.equal(result.submissionBlockers.length, 1);
});

test("an independent ZIP reader verifies every archived byte and no checkout material", async (t) => {
  const { directory } = await fixture(t),
    result = await validatePackage();
  const zip = path.join(directory, "plugin.zip");
  await writeFile(zip, createZip(result.files));
  // The OS reader validates the central directory and all CRCs independently.
  execFileSync("/usr/bin/unzip", ["-t", zip], { stdio: "pipe" });
  const names = execFileSync("/usr/bin/unzip", ["-Z1", zip], {
    encoding: "utf8",
  })
    .trim()
    .split("\n");
  assert.deepEqual(names, [...packageFiles].sort());
  for (const file of result.files)
    assert.deepEqual(
      execFileSync("/usr/bin/unzip", ["-p", zip, file.name]),
      file.data,
    );
  assert.ok(
    names.every(
      (name) =>
        !name.includes("..") &&
        !name.startsWith("/") &&
        !name.includes(".env") &&
        !name.includes(".git"),
    ),
  );
});

test("ZIP bytes ignore source mtimes, permissions and input enumeration order", async (t) => {
  const { root } = await fixture(t),
    before = createZip((await validatePackage(root)).files);
  for (const name of packageFiles) {
    await utimes(
      path.join(root, name),
      new Date("2020-05-01"),
      new Date("2023-08-02"),
    );
    await chmod(path.join(root, name), 0o600);
  }
  const files = (await validatePackage(root)).files;
  assert.deepEqual(createZip(files.reverse()), before);
  assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
});

test("Claude Code's manifest, server config and builder skill stay out of the ChatGPT package", async () => {
  const { files } = await validatePackage(pluginRoot);
  const names = files.map((file) => file.name);
  for (const name of claudeOnlyFiles) assert.ok(!names.includes(name), name);
});
test("secret-like unallowlisted files cause failure rather than entering the archive", async (t) => {
  const { root } = await fixture(t);
  await writeFile(
    path.join(root, ".env.local"),
    "SYNTHETIC_PRIVATE_VALUE=fixture",
  );
  await assert.rejects(validatePackage(root), /Unexpected file: .env.local/);
});

test("unknown directories and missing required files fail closed", async (t) => {
  const { root } = await fixture(t);
  await mkdir(path.join(root, "private-notes"));
  await assert.rejects(validatePackage(root), /Unexpected directory/);
  await rm(path.join(root, "private-notes"), { recursive: true });
  await unlink(path.join(root, "assets/logo.png"));
  await assert.rejects(
    validatePackage(root),
    /Missing package file: assets\/logo.png/,
  );
});

test("allowlisted asset symlinks cannot copy outside material", async (t) => {
  const { directory, root } = await fixture(t);
  const outside = path.join(directory, "outside.png");
  await writeFile(outside, "synthetic private fixture");
  await unlink(path.join(root, "assets/icon.png"));
  await symlink(outside, path.join(root, "assets/icon.png"));
  await assert.rejects(validatePackage(root), /Symlinks forbidden/);
});

test("symlinked package root and hardlinked files are rejected", async (t) => {
  const { directory, root } = await fixture(t),
    alias = path.join(directory, "alias");
  await symlink(root, alias);
  await assert.rejects(validatePackage(alias), /real directory/);
  await link(
    path.join(root, "README.md"),
    path.join(directory, "readme-alias"),
  );
  await assert.rejects(validatePackage(root), /single-link regular file/);
});

test("remote endpoint substitutions, auth headers and extra servers are rejected", async (t) => {
  const { root } = await fixture(t);
  const original = await readFile(path.join(root, "mcp.json"));
  for (const edit of [
    (data) => {
      data.mcpServers["buffalo-discovery"].url = "http://localhost:3000/mcp";
    },
    (data) => {
      data.mcpServers["buffalo-discovery"].headers = {
        Authorization: "synthetic-fixture",
      };
    },
    (data) => {
      data.mcpServers.private = { type: "streamable-http", url: remoteURL };
    },
    (data) => {
      data.mcpServers["buffalo-discovery"].extensions["com.openai"].auth = {
        type: "none",
      };
    },
    (data) => {
      delete data.mcpServers["buffalo-discovery"].extensions;
    },
  ]) {
    await writeFile(path.join(root, "mcp.json"), original);
    await editJson(root, "mcp.json", edit);
    await assert.rejects(
      validatePackage(root),
      /canonical streamable-http|unexpected field|auth\.type|must be an object/,
    );
  }
});

test("publication countries must be ISO alpha-2 codes", async (t) => {
  const { root } = await fixture(t);
  const original = await readFile(path.join(root, "plugin.json"));
  for (const countries of [[], ["USA"], "US"]) {
    await writeFile(path.join(root, "plugin.json"), original);
    await editJson(root, "plugin.json", (data) => {
      data.extensions["com.openai"].publication.countries = countries;
    });
    await assert.rejects(validatePackage(root), /publication\.countries/);
  }
});

test("registered app references and execution hooks are rejected in submission package", async (t) => {
  const { root } = await fixture(t);
  const original = await readFile(path.join(root, "plugin.json"));
  for (const field of ["apps", "hooks"]) {
    await writeFile(path.join(root, "plugin.json"), original);
    await editJson(root, "plugin.json", (data) => {
      data.extensions["com.openai"][field] = "./unapproved.json";
    });
    await assert.rejects(validatePackage(root), /unexpected field/);
  }
});

test("traversing asset paths, invalid PNG dimensions and oversized files fail", async (t) => {
  const { root } = await fixture(t);
  const original = await readFile(path.join(root, "plugin.json"));
  await editJson(root, "plugin.json", (data) => {
    data.extensions["com.openai"].interface.logo = "./../../private.png";
  });
  await assert.rejects(validatePackage(root), /expected packaged asset/);
  await writeFile(path.join(root, "plugin.json"), original);
  const icon = await readFile(path.join(root, "assets/icon.png"));
  icon.writeUInt32BE(30, 16);
  await writeFile(path.join(root, "assets/icon.png"), icon);
  await assert.rejects(validatePackage(root), /square icon/);
  await writeFile(
    path.join(root, "assets/icon.png"),
    Buffer.alloc(5 * 1024 * 1024 + 1),
  );
  await assert.rejects(validatePackage(root), /Invalid file size/);
});

test("missing skill metadata or mismatched MCP dependency fails installed-reference checks", async (t) => {
  const { root } = await fixture(t),
    skillPath = path.join(root, "skills/buffalo-seeker/SKILL.md");
  const skill = await readFile(skillPath);
  await writeFile(skillPath, "No skill frontmatter");
  await assert.rejects(validatePackage(root), /Valid skill name/);
  await writeFile(skillPath, skill);
  await writeFile(
    path.join(root, "skills/buffalo-seeker/agents/openai.yaml"),
    "dependencies: []",
  );
  await assert.rejects(validatePackage(root), /MCP dependency/);
});

test("the skill names only tools the public MCP still has", async (t) => {
  const { root } = await fixture(t),
    skillPath = path.join(root, "skills/buffalo-seeker/SKILL.md");
  const skill = await readFile(skillPath, "utf8");
  assert.ok((await readPublicMcpTools()).includes("search_jobs"));
  await writeFile(skillPath, `${skill}\nUse \`minAnnualPay\` and \`book_space\`.\n`);
  await assert.rejects(
    validatePackage(root),
    /SKILL\.md names book_space, which the public MCP no longer has/,
  );
});

test("partial host evaluation inventories and unsupported metadata cannot pass", async (t) => {
  const { root } = await fixture(t);
  const original = await readFile(path.join(root, "plugin.json"));
  await editJson(root, "plugin.json", (data) => {
    data.extensions["com.openai"].review.test_cases.negative.pop();
  });
  await assert.rejects(validatePackage(root), /Exactly 3 negative/);
  await writeFile(path.join(root, "plugin.json"), original);
  await editJson(root, "plugin.json", (data) => {
    data.extensions["com.openai"].review.test_credentials = "synthetic-fixture";
  });
  await assert.rejects(
    validatePackage(root),
    /unexpected field test_credentials/,
  );
});

test("submission metadata check preserves real missing gates", async () => {
  await assert.rejects(
    validatePackage(pluginRoot, { submissionReady: true }),
    /demo_recording_url/,
  );
});

test("JSON boundary guards reject non-object metadata and non-string fields", async (t) => {
  const { root } = await fixture(t);
  const original = await readFile(path.join(root, "plugin.json"));
  for (const value of [null, 42, true, [], {}]) {
    await writeFile(path.join(root, "plugin.json"), original);
    await editJson(root, "plugin.json", (data) => {
      data.description = value;
    });
    await assert.rejects(validatePackage(root), /invalid text/);
  }
  for (const value of [null, 42, true, [], "metadata"]) {
    await writeFile(path.join(root, "plugin.json"), original);
    await editJson(root, "plugin.json", (data) => {
      data.extensions["com.openai"].interface = value;
    });
    await assert.rejects(validatePackage(root), /must be an object/);
  }
});

test("archive creation rejects unallowlisted and duplicate entries", async () => {
  const { files } = await validatePackage();
  assert.throws(
    () =>
      createZip([
        ...files,
        { name: "../private", data: Buffer.from("fixture") },
      ]),
    /exactly the allowlisted/,
  );
  assert.throws(
    () =>
      createZip(files.map((file, index) => (index === 0 ? files[1] : file))),
    /exactly the allowlisted/,
  );
});

// The packager refuses any Node but the pinned one, because zlib output (and
// so the zip's bytes) can change between releases. Hosts that build on another
// 24.x skip only this end-to-end CLI check.
const pinnedNode = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
).engines.node;
const PINNED_NODE = process.versions.node === pinnedNode;

test(
  "CLI produces the same artifact twice, checks without writing, refuses overwrite and bad flags",
  {
    skip: PINNED_NODE
      ? false
      : `needs pinned Node ${pinnedNode}, running ${process.versions.node}`,
  },
  async (t) => {
    const { directory } = await fixture(t),
      script = fileURLToPath(
        new URL("./package-buffalo-plugin.mjs", import.meta.url),
      );
    const output = path.join(directory, "review.zip");
    const call = (args) =>
      execFileSync(process.execPath, [script, ...args], { encoding: "utf8" });
    const check = JSON.parse(call(["--check"]));
    assert.equal(check.output, null);
    const first = JSON.parse(call(["--out", output]));
    assert.equal(first.sha256, check.sha256);
    assert.equal(JSON.parse(call(["--out", output])).sha256, first.sha256);
    await writeFile(output, "existing different artifact");
    assert.throws(() => call(["--out", output]), /different content/);
    assert.throws(() => call(["--out"]), /requires one path/);
    assert.throws(() => call(["--root", pluginRoot]), /Unknown argument/);
    assert.throws(
      () => call(["--check", "--out", output]),
      /cannot be combined/,
    );
  },
);
