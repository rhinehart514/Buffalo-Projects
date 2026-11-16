import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = resolve(SCRIPT_DIR, "..");
const DEFAULT_BASELINE_PATH = join(DEFAULT_ROOT, ".anti-slop-baseline.json");
const BASELINE_VERSION = 2;
const SOURCE_EXTENSIONS = new Set([
  ".cjs",
  ".js",
  ".jsx",
  ".mjs",
  ".ts",
  ".tsx",
]);
const IGNORED_DIRECTORIES = new Set([
  ".agent",
  ".agents",
  ".claude",
  ".codex",
  ".continue",
  ".croki",
  ".cursor",
  ".drover-worktrees",
  ".front-facing",
  ".gemini",
  ".git",
  ".opencode",
  ".pi",
  ".roo",
  ".scratch",
  ".windsurf",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
  "tmp",
]);
const NO_FILES_NOTICE = "No files found to lint.";
const SUPPRESSION_PATTERN =
  /^(?:\/\/|\/\*)\s*(oxlint-disable(?:-next-line|-line)?(?:\s+[^\r\n*]*)?)/u;

export function normalizeFingerprintText(value) {
  return String(value ?? "")
    .replace(/\s+/gu, " ")
    .trim();
}

function relativePath(root, path) {
  return relative(root, resolve(root, path)).split("\\").join("/");
}

function sourceContext(source, diagnostic) {
  const line = diagnostic.labels?.[0]?.span?.line;
  if (!Number.isInteger(line) || line < 1) return "";
  return normalizeFingerprintText(source.split(/\r?\n/u)[line - 1] ?? "");
}

function findingKey(finding) {
  return JSON.stringify({
    rule: finding.rule,
    file: finding.file,
    context: finding.context,
    message: finding.message,
  });
}

function suppressionKey(suppression) {
  return JSON.stringify({
    file: suppression.file,
    directive: suppression.directive,
    rules: suppression.rules,
    reason: suppression.reason,
    context: suppression.context,
  });
}

function aggregate(items, keyFor) {
  const entries = new Map();
  for (const item of items) {
    const key = keyFor(item);
    const previous = entries.get(key);
    entries.set(key, { ...item, count: (previous?.count ?? 0) + 1 });
  }
  return entries;
}

function sortEntries(entries) {
  return [...entries].sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      (a.context ?? "").localeCompare(b.context ?? "") ||
      (a.message ?? "").localeCompare(b.message ?? ""),
  );
}

export function collectAntiSlopFindings(root, diagnostics) {
  const absoluteRoot = resolve(root);
  const sources = new Map();
  const findings = [];
  const nativeErrors = [];
  for (const diagnostic of diagnostics ?? []) {
    if (
      typeof diagnostic.code !== "string" ||
      !diagnostic.code.startsWith("anti-slop(")
    ) {
      if (diagnostic.severity === "error") nativeErrors.push(diagnostic);
      continue;
    }
    const file = relativePath(absoluteRoot, diagnostic.filename);
    const absoluteFile = resolve(absoluteRoot, file);
    let source = sources.get(absoluteFile);
    if (source === undefined) {
      source = existsSync(absoluteFile)
        ? readFileSync(absoluteFile, "utf8")
        : "";
      sources.set(absoluteFile, source);
    }
    findings.push({
      rule: diagnostic.code,
      file,
      context: sourceContext(source, diagnostic),
      message: normalizeFingerprintText(diagnostic.message),
    });
  }
  return { findings, nativeErrors };
}

function isScannedSource(file) {
  if (!SOURCE_EXTENSIONS.has(extname(file))) return false;
  return !file
    .split("/")
    .slice(0, -1)
    .some(
      (segment) =>
        IGNORED_DIRECTORIES.has(segment) || segment.startsWith(".next"),
    );
}

// Tracked plus untracked-but-not-ignored files, so gitignored scratch copies
// (.cleanup-audit/, .scratch/, output/) never reach the ratchet. Returns null
// when `root` is not the top of a git checkout.
function gitSourceFiles(root) {
  const topLevel = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    cwd: root,
    encoding: "utf8",
  });
  if (topLevel.status !== 0) return null;
  if (realpathSync(topLevel.stdout.trim()) !== realpathSync(root)) return null;
  const listed = spawnSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8", maxBuffer: 50 * 1024 * 1024 },
  );
  if (listed.status !== 0) return null;
  return [...new Set(listed.stdout.split("\0").filter(Boolean))]
    .filter(isScannedSource)
    .map((file) => join(root, file))
    .filter((path) => existsSync(path));
}

function walkSourceFiles(directory, files = []) {
  for (const entry of readdirSync(directory)) {
    if (IGNORED_DIRECTORIES.has(entry) || entry.startsWith(".next")) continue;
    const path = join(directory, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) walkSourceFiles(path, files);
    else if (SOURCE_EXTENSIONS.has(extname(path))) files.push(path);
  }
  return files;
}

export function listAntiSlopSourceFiles(root = DEFAULT_ROOT) {
  const absoluteRoot = resolve(root);
  return gitSourceFiles(absoluteRoot) ?? walkSourceFiles(absoluteRoot);
}

// Restrict a run to explicit paths (for example lefthook's staged files).
// Baseline fingerprints are per file, so a subset compares cleanly.
export function selectAntiSlopFiles(root, paths) {
  const absoluteRoot = resolve(root);
  const scanned = new Set(listAntiSlopSourceFiles(absoluteRoot));
  return [...new Set(paths.map((path) => resolve(absoluteRoot, path)))].filter(
    (path) => scanned.has(path),
  );
}

function parseSuppression(file, line, raw) {
  const directive = raw.match(/^oxlint-disable(?:-next-line|-line)?/u)?.[0];
  if (!directive) return null;
  const remainder = raw.slice(directive.length).trim();
  const reasonMarker = remainder.indexOf("--");
  const ruleText =
    reasonMarker === -1 ? remainder : remainder.slice(0, reasonMarker);
  const reason =
    reasonMarker === -1
      ? ""
      : normalizeFingerprintText(remainder.slice(reasonMarker + 2));
  const rules = ruleText
    .split(/[\s,]+/u)
    .map((rule) => rule.trim())
    .filter(Boolean)
    .sort();
  if (rules.length > 0 && !rules.some((rule) => rule.startsWith("anti-slop/")))
    return null;
  return {
    file,
    line,
    directive,
    rules,
    reason,
    context: normalizeFingerprintText(raw),
    fileWide: directive === "oxlint-disable",
    broad: rules.length === 0,
  };
}

function sourceComment(line) {
  let quote = null;
  let escaped = false;
  for (let index = 0; index < line.length - 1; index += 1) {
    const character = line[index];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === quote) {
        quote = null;
      }
      continue;
    }
    if (character === '"' || character === "'" || character === "`") {
      quote = character;
      continue;
    }
    if (
      character === "/" &&
      (line[index + 1] === "/" || line[index + 1] === "*") &&
      line[index - 1] !== "\\"
    ) {
      return line.slice(index);
    }
  }
  return null;
}

export function scanAntiSlopSuppressions(root = DEFAULT_ROOT, files) {
  const absoluteRoot = resolve(root);
  const suppressions = [];
  const paths = files ?? listAntiSlopSourceFiles(absoluteRoot);
  for (const path of [...paths].sort()) {
    const file = relativePath(absoluteRoot, path);
    const lines = readFileSync(path, "utf8").split(/\r?\n/u);
    for (let index = 0; index < lines.length; index += 1) {
      const match = sourceComment(lines[index])?.match(SUPPRESSION_PATTERN);
      const suppression = match?.[1]
        ? parseSuppression(file, index + 1, match[1])
        : null;
      if (suppression) suppressions.push(suppression);
    }
  }
  return suppressions;
}

function totalsFor(findings) {
  const totals = new Map();
  for (const finding of findings) {
    totals.set(finding.rule, (totals.get(finding.rule) ?? 0) + 1);
  }
  return Object.fromEntries([...totals].sort(([a], [b]) => a.localeCompare(b)));
}

export function createAntiSlopBaseline({ findings, suppressions }) {
  const categories = {};
  const byRule = new Map();
  for (const entry of aggregate(findings, findingKey).values()) {
    const entries = byRule.get(entry.rule) ?? [];
    entries.push({
      file: entry.file,
      context: entry.context,
      message: entry.message,
      count: entry.count,
    });
    byRule.set(entry.rule, entries);
  }
  for (const [rule, entries] of [...byRule].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    categories[rule] = sortEntries(entries);
  }
  const reviewedSuppressions = sortEntries(
    [...aggregate(suppressions, suppressionKey).values()].map((entry) => ({
      file: entry.file,
      directive: entry.directive,
      rules: entry.rules,
      reason: entry.reason,
      context: entry.context,
      count: entry.count,
    })),
  );
  return {
    version: BASELINE_VERSION,
    description:
      "Reviewed anti-slop findings and inherited suppressions. Removals pass; new fingerprints or duplicate occurrences fail; new suppressions must be targeted and reasoned.",
    totals: totalsFor(findings),
    categories,
    suppressions: reviewedSuppressions,
  };
}

function baselineFindingCounts(baseline) {
  const counts = new Map();
  for (const [rule, entries] of Object.entries(baseline.categories ?? {})) {
    for (const entry of entries ?? []) {
      counts.set(findingKey({ rule, ...entry }), Number(entry.count) || 0);
    }
  }
  return counts;
}

function baselineSuppressionCounts(baseline) {
  const counts = new Map();
  for (const entry of baseline?.suppressions ?? []) {
    counts.set(suppressionKey(entry), Number(entry.count) || 0);
  }
  return counts;
}

function excessEntries(items, keyFor, allowed) {
  const excess = [];
  for (const [key, entry] of aggregate(items, keyFor)) {
    const permitted = allowed.get(key) ?? 0;
    if (entry.count > permitted)
      excess.push({ ...entry, count: entry.count - permitted });
  }
  return sortEntries(excess);
}

export function compareAntiSlopToBaseline(report, baseline) {
  if (baseline?.version !== BASELINE_VERSION) {
    return {
      baselineError: `expected anti-slop baseline version ${BASELINE_VERSION}`,
      newFindings: [],
      newSuppressions: [],
      invalidSuppressions: [],
    };
  }
  const missingReasons = report.suppressions.filter(
    (suppression) => !suppression.reason,
  );
  return {
    baselineError: null,
    newFindings: excessEntries(
      report.findings,
      findingKey,
      baselineFindingCounts(baseline),
    ),
    newSuppressions: excessEntries(
      report.suppressions.filter((suppression) => suppression.reason),
      suppressionKey,
      baselineSuppressionCounts(baseline),
    ),
    invalidSuppressions: sortEntries(missingReasons),
  };
}

function loadBaseline(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`could not parse ${path}: ${error.message}`);
  }
}

export function collectOxlintDiagnostics(
  root,
  run = spawnSync,
  targets = ["."],
) {
  // Invoke the installed CLI directly so package-manager notices cannot pollute JSON.
  const result = run(
    process.execPath,
    [
      join(root, "node_modules", "oxlint", "bin", "oxlint"),
      "--format",
      "json",
      ...targets,
    ],
    {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(
      `Oxlint did not complete (status ${result.status}, signal ${result.signal}).\n${result.stderr || ""}`,
    );
  }
  if (!result.stdout)
    throw new Error(result.stderr || "Oxlint produced no report.");
  // When every target is ignored by .oxlintrc.json, Oxlint prints this notice
  // ahead of an empty JSON report.
  const report = result.stdout.startsWith(NO_FILES_NOTICE)
    ? result.stdout.slice(result.stdout.indexOf("{"))
    : result.stdout;
  try {
    return JSON.parse(report).diagnostics ?? [];
  } catch {
    throw new Error(
      `Could not parse Oxlint's JSON report.\n${result.stderr || result.stdout.slice(0, 2_000)}`,
    );
  }
}

function currentReport(root, diagnostics, files) {
  const targets = files ? files.map((path) => relativePath(root, path)) : ["."];
  const lint = collectAntiSlopFindings(
    root,
    diagnostics ?? collectOxlintDiagnostics(root, spawnSync, targets),
  );
  return { ...lint, suppressions: scanAntiSlopSuppressions(root, files) };
}

function printTotals(findings) {
  const totals = totalsFor(findings);
  const total = Object.values(totals).reduce((sum, count) => sum + count, 0);
  process.stdout.write(
    `Anti-slop ratchet: ${total} inherited findings across ${Object.keys(totals).length} rules.\n`,
  );
  for (const [rule, count] of Object.entries(totals))
    process.stdout.write(`${rule}: ${count}\n`);
}

function printComparison(comparison, nativeErrors) {
  if (comparison.baselineError)
    process.stderr.write(`${comparison.baselineError}.\n`);
  if (comparison.newFindings.length > 0) {
    process.stderr.write("New anti-slop findings (ratchet failed):\n");
    for (const finding of comparison.newFindings) {
      const duplicate =
        finding.count > 1 ? ` (${finding.count} occurrences)` : "";
      process.stderr.write(
        `- ${finding.file} [${finding.rule}]${duplicate}\n  ${finding.context || finding.message}\n`,
      );
    }
  }
  if (comparison.invalidSuppressions.length > 0) {
    process.stderr.write("Anti-slop suppressions missing a review reason:\n");
    for (const suppression of comparison.invalidSuppressions) {
      process.stderr.write(
        `- ${suppression.file}:${suppression.line} ${suppression.context}\n`,
      );
    }
  }
  if (comparison.newSuppressions.length > 0) {
    process.stderr.write("New unreviewed anti-slop suppressions:\n");
    for (const suppression of comparison.newSuppressions) {
      const scope =
        suppression.fileWide || suppression.broad
          ? " (broad/file-wide disables are not accepted)"
          : "";
      process.stderr.write(
        `- ${suppression.file}:${suppression.line} ${suppression.context}${scope}\n`,
      );
    }
  }
  if (nativeErrors.length > 0)
    process.stderr.write(
      `${nativeErrors.length} non-baselined Oxlint errors.\n`,
    );
}

function hasFailures(comparison, nativeErrors) {
  return Boolean(
    comparison.baselineError ||
    comparison.newFindings.length ||
    comparison.newSuppressions.length ||
    comparison.invalidSuppressions.length ||
    nativeErrors.length,
  );
}

export function runAntiSlopCheck({
  root = DEFAULT_ROOT,
  baselinePath = DEFAULT_BASELINE_PATH,
  updateBaseline = false,
  diagnostics,
  files,
} = {}) {
  const absoluteRoot = resolve(root);
  if (files && updateBaseline) {
    process.stderr.write(
      "--update-baseline needs the full tree; drop the file list.\n",
    );
    return 1;
  }
  const selected = files ? selectAntiSlopFiles(absoluteRoot, files) : null;
  if (selected?.length === 0) {
    process.stdout.write("Anti-slop ratchet: no source files to check.\n");
    return 0;
  }
  const report = currentReport(absoluteRoot, diagnostics, selected);
  printTotals(report.findings);
  const existingBaseline = loadBaseline(baselinePath);
  if (updateBaseline) {
    if (report.nativeErrors.length > 0) {
      process.stderr.write(
        "Refusing to update the anti-slop baseline while native Oxlint errors exist.\n",
      );
      return 1;
    }
    const missingReasons = report.suppressions.filter(
      (suppression) => !suppression.reason,
    );
    if (missingReasons.length > 0) {
      printComparison(
        {
          baselineError: null,
          newFindings: [],
          newSuppressions: [],
          invalidSuppressions: missingReasons,
        },
        [],
      );
      process.stderr.write(
        "Refusing to baseline suppressions without reasons.\n",
      );
      return 1;
    }
    // The one-time scalar-to-fingerprint migration may preserve reviewed legacy
    // file disables. A missing or versioned baseline cannot accept new ones.
    if (existingBaseline?.version === BASELINE_VERSION || !existingBaseline) {
      const newSuppressions = excessEntries(
        report.suppressions,
        suppressionKey,
        baselineSuppressionCounts(existingBaseline),
      );
      const forbidden = newSuppressions.filter(
        (suppression) => suppression.fileWide || suppression.broad,
      );
      if (forbidden.length > 0) {
        printComparison(
          {
            baselineError: null,
            newFindings: [],
            newSuppressions: forbidden,
            invalidSuppressions: [],
          },
          [],
        );
        process.stderr.write(
          "Refusing to add broad or file-wide suppressions to the reviewed baseline.\n",
        );
        return 1;
      }
    }
    writeFileSync(
      baselinePath,
      `${JSON.stringify(createAntiSlopBaseline(report), null, 2)}\n`,
    );
    process.stdout.write(
      `Updated reviewed anti-slop baseline: ${relative(absoluteRoot, baselinePath)}\n`,
    );
    return 0;
  }
  if (!existingBaseline) {
    process.stderr.write(
      "Anti-slop baseline is missing. Review the report, then run --update-baseline explicitly.\n",
    );
    return 1;
  }
  const comparison = compareAntiSlopToBaseline(report, existingBaseline);
  printComparison(comparison, report.nativeErrors);
  if (hasFailures(comparison, report.nativeErrors)) {
    process.stderr.write(
      "Remove the finding or review a targeted exception before updating the baseline.\n",
    );
    return 1;
  }
  return 0;
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) {
  // Usage: check-anti-slop-baseline.mjs [--update-baseline] [--files <path>...]
  const argv = process.argv.slice(2);
  const filesIndex = argv.indexOf("--files");
  process.exitCode = runAntiSlopCheck({
    updateBaseline: argv.includes("--update-baseline"),
    files: filesIndex === -1 ? undefined : argv.slice(filesIndex + 1),
  });
}
