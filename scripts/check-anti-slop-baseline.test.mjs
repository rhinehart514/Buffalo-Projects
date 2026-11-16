import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, test } from "node:test";

import {
  collectAntiSlopFindings,
  collectOxlintDiagnostics,
  compareAntiSlopToBaseline,
  createAntiSlopBaseline,
  normalizeFingerprintText,
  runAntiSlopCheck,
  scanAntiSlopSuppressions,
  selectAntiSlopFiles,
} from "./check-anti-slop-baseline.mjs";

const fixtures = [];

test("invokes Oxlint without package-manager output and accepts reported lint failures", () => {
  const diagnostics = [{ code: "anti-slop(example)", severity: "error" }];
  const result = collectOxlintDiagnostics(
    "/repo",
    (executable, args, options) => {
      assert.equal(executable, process.execPath);
      assert.deepEqual(args, [
        "/repo/node_modules/oxlint/bin/oxlint",
        "--format",
        "json",
        ".",
      ]);
      assert.equal(options.cwd, "/repo");
      return { status: 1, stdout: JSON.stringify({ diagnostics }), stderr: "" };
    },
  );
  assert.deepEqual(result, diagnostics);
});

test("a file list that Oxlint ignores entirely is a clean report", () => {
  const result = collectOxlintDiagnostics("/repo", () => ({
    status: 0,
    stdout:
      'No files found to lint. Please check your paths and ignore patterns.\n{ "diagnostics": [],\n "number_of_files": 0 }\n',
    stderr: "",
  }));
  assert.deepEqual(result, []);
});

test("does not accept an interrupted linter as a clean report", () => {
  assert.throws(
    () =>
      collectOxlintDiagnostics("/repo", () => ({
        status: null,
        signal: "SIGTERM",
        stdout: '{"diagnostics":[]}',
        stderr: "",
      })),
    /Oxlint did not complete/,
  );
});

test("suppression scan excludes nested agent worktrees but includes new source files", async () => {
  const directive =
    "// oxlint-disable-next-line anti-slop/example -- Fixture boundary.\n";
  const root = await fixture({
    "src/new.ts": directive,
    ".drover-worktrees/other/src/file.ts": directive,
  });
  assert.deepEqual(
    scanAntiSlopSuppressions(root).map((entry) => entry.file),
    ["src/new.ts"],
  );
});

test("suppression scan skips gitignored scratch copies in a git checkout", async () => {
  const directive = "// oxlint-disable-next-line anti-slop/example\n";
  const root = await fixture({
    ".gitignore": "/.cleanup-audit/\n/output/\n",
    "src/tracked.ts": directive,
    "src/untracked.ts": directive,
    ".cleanup-audit/src/tracked.ts": directive,
    "output/copy.ts": directive,
  });
  const init = spawnSync("git", ["init", "-q"], { cwd: root });
  assert.equal(init.status, 0);
  spawnSync("git", ["add", "src/tracked.ts", ".gitignore"], { cwd: root });
  assert.deepEqual(
    scanAntiSlopSuppressions(root).map((entry) => entry.file),
    ["src/tracked.ts", "src/untracked.ts"],
  );
});

test("an explicit file list narrows the scan to existing source files", async () => {
  const directive =
    "// oxlint-disable-next-line anti-slop/example -- Fixture boundary.\n";
  const root = await fixture({
    "src/a.ts": directive,
    "src/b.ts": directive,
    "README.md": directive,
  });
  const selected = selectAntiSlopFiles(root, [
    "src/a.ts",
    "README.md",
    "src/deleted.ts",
  ]);
  assert.deepEqual(
    scanAntiSlopSuppressions(root, selected).map((entry) => entry.file),
    ["src/a.ts"],
  );
});

afterEach(async () => {
  await Promise.all(
    fixtures
      .splice(0)
      .map((path) => rm(path, { force: true, recursive: true })),
  );
});

async function fixture(files) {
  const root = await mkdtemp(join(tmpdir(), "buffalo-anti-slop-"));
  fixtures.push(root);
  for (const [path, contents] of Object.entries(files)) {
    const absolute = join(root, path);
    await mkdir(join(absolute, ".."), { recursive: true });
    await writeFile(absolute, contents);
  }
  return root;
}

function finding(overrides = {}) {
  return {
    rule: "anti-slop(example)",
    file: "src/example.ts",
    context: "export const value = unsafe();",
    message: "Do not use unsafe values.",
    ...overrides,
  };
}

function targetedSuppression(overrides = {}) {
  return {
    file: "src/example.ts",
    line: 1,
    directive: "oxlint-disable-next-line",
    rules: ["anti-slop/example"],
    reason: "The provider owns this boundary.",
    context:
      "oxlint-disable-next-line anti-slop/example -- The provider owns this boundary.",
    fileWide: false,
    broad: false,
    ...overrides,
  };
}

test("fingerprints normalized rule, path, context, and message while totals stay summaries", async () => {
  const root = await fixture({
    "src/example.ts": "export   const value = unsafe();\n",
  });
  const report = collectAntiSlopFindings(root, [
    {
      code: "anti-slop(example)",
      severity: "error",
      filename: join(root, "src/example.ts"),
      message: "Do not   use\nunsafe values.",
      labels: [{ span: { line: 1 } }],
    },
  ]);
  const baseline = createAntiSlopBaseline({
    findings: report.findings,
    suppressions: [],
  });

  assert.equal(normalizeFingerprintText("  one\n two  "), "one two");
  assert.equal(baseline.version, 2);
  assert.equal(baseline.totals["anti-slop(example)"], 1);
  assert.deepEqual(baseline.categories["anti-slop(example)"], [
    {
      file: "src/example.ts",
      context: "export const value = unsafe();",
      message: "Do not use unsafe values.",
      count: 1,
    },
  ]);
});

test("ratchet allows removals but rejects equal-count substitutions", () => {
  const reviewed = [finding(), finding({ file: "src/removable.ts" })];
  const baseline = createAntiSlopBaseline({
    findings: reviewed,
    suppressions: [],
  });

  assert.deepEqual(
    compareAntiSlopToBaseline(
      { findings: [reviewed[0]], suppressions: [] },
      baseline,
    ).newFindings,
    [],
  );

  const comparison = compareAntiSlopToBaseline(
    {
      findings: [finding({ context: "export const value = replacement();" })],
      suppressions: [],
    },
    baseline,
  );
  assert.equal(comparison.newFindings.length, 1);
  assert.equal(
    comparison.newFindings[0].context,
    "export const value = replacement();",
  );
});

test("ratchet rejects additional duplicate occurrences", () => {
  const reviewed = finding();
  const baseline = createAntiSlopBaseline({
    findings: [reviewed],
    suppressions: [],
  });
  const comparison = compareAntiSlopToBaseline(
    { findings: [reviewed, reviewed], suppressions: [] },
    baseline,
  );
  assert.equal(comparison.newFindings[0].count, 1);
});

test("suppression scanner records targeted, file-wide, broad, and missing-reason directives", async () => {
  const root = await fixture({
    "src/example.ts": [
      "// oxlint-disable-next-line anti-slop/example -- Reviewed provider boundary.",
      "unsafe();",
      "// oxlint-disable anti-slop/example -- Legacy file exception.",
      "// oxlint-disable-next-line anti-slop/other",
      "// oxlint-disable-next-line eslint/no-console -- Not an anti-slop rule.",
      "// oxlint-disable -- Broad exception.",
      "unsafe(); // oxlint-disable-line anti-slop/example -- Reviewed inline exception.",
      'const example = "// oxlint-disable anti-slop/example -- This is a string.";',
    ].join("\n"),
  });
  const suppressions = scanAntiSlopSuppressions(root);

  assert.equal(suppressions.length, 5);
  assert.equal(suppressions[0].fileWide, false);
  assert.equal(suppressions[1].fileWide, true);
  assert.equal(suppressions[2].reason, "");
  assert.equal(suppressions[3].broad, true);
  assert.equal(suppressions[4].directive, "oxlint-disable-line");
});

test("reviewed suppressions may be removed but new or reasonless suppressions fail", () => {
  const reviewed = targetedSuppression();
  const baseline = createAntiSlopBaseline({
    findings: [],
    suppressions: [reviewed],
  });
  assert.deepEqual(
    compareAntiSlopToBaseline({ findings: [], suppressions: [] }, baseline)
      .newSuppressions,
    [],
  );

  const comparison = compareAntiSlopToBaseline(
    {
      findings: [],
      suppressions: [
        reviewed,
        targetedSuppression({
          file: "src/new.ts",
          context:
            "oxlint-disable-next-line anti-slop/example -- New provider boundary.",
          reason: "New provider boundary.",
        }),
        targetedSuppression({
          file: "src/missing.ts",
          context: "oxlint-disable-next-line anti-slop/example",
          reason: "",
        }),
      ],
    },
    baseline,
  );
  assert.equal(comparison.newSuppressions.length, 1);
  assert.equal(comparison.invalidSuppressions.length, 1);

  const duplicated = compareAntiSlopToBaseline(
    { findings: [], suppressions: [reviewed, reviewed] },
    baseline,
  );
  assert.equal(duplicated.newSuppressions[0].count, 1);
});

test("baseline format is versioned", () => {
  const comparison = compareAntiSlopToBaseline(
    { findings: [], suppressions: [] },
    { "anti-slop(example)": 1 },
  );
  assert.match(comparison.baselineError, /version 2/u);
});

test("baseline writes require the explicit update flag", async () => {
  const root = await fixture({ "src/example.ts": "unsafe();\n" });
  const baselinePath = join(root, ".anti-slop-baseline.json");
  const diagnostics = [
    {
      code: "anti-slop(example)",
      severity: "error",
      filename: join(root, "src/example.ts"),
      message: "Unsafe.",
      labels: [{ span: { line: 1 } }],
    },
  ];

  assert.equal(runAntiSlopCheck({ root, baselinePath, diagnostics }), 1);
  assert.equal(existsSync(baselinePath), false);
  assert.equal(
    runAntiSlopCheck({ root, baselinePath, diagnostics, updateBaseline: true }),
    0,
  );
  assert.equal(existsSync(baselinePath), true);
});

test("a versioned baseline update refuses new file-wide suppressions", async () => {
  const root = await fixture({
    "src/example.ts":
      "// oxlint-disable anti-slop/example -- New file-wide exception.\nunsafe();\n",
    ".anti-slop-baseline.json": `${JSON.stringify(
      createAntiSlopBaseline({ findings: [], suppressions: [] }),
    )}\n`,
  });
  assert.equal(
    runAntiSlopCheck({
      root,
      baselinePath: join(root, ".anti-slop-baseline.json"),
      diagnostics: [],
      updateBaseline: true,
    }),
    1,
  );
});

test("a versioned baseline update refuses rule-less broad suppressions", async () => {
  const root = await fixture({
    "src/example.ts":
      "// oxlint-disable-next-line -- New broad exception.\nunsafe();\n",
    ".anti-slop-baseline.json": `${JSON.stringify(
      createAntiSlopBaseline({ findings: [], suppressions: [] }),
    )}\n`,
  });
  assert.equal(
    runAntiSlopCheck({
      root,
      baselinePath: join(root, ".anti-slop-baseline.json"),
      diagnostics: [],
      updateBaseline: true,
    }),
    1,
  );
});
