import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const baseline = JSON.parse(
  readFileSync(new URL("../.anti-slop-baseline.json", import.meta.url), "utf8"),
);
const result = spawnSync(
  "pnpm",
  ["exec", "oxlint", "--format", "json", "."],
  {
    cwd: new URL("..", import.meta.url),
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  },
);

if (!result.stdout) {
  process.stderr.write(result.stderr || "Oxlint produced no report.\n");
  process.exit(1);
}

let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  process.stderr.write("Could not parse Oxlint's JSON report.\n");
  process.stderr.write(result.stderr || result.stdout.slice(0, 2_000));
  process.exit(1);
}

const counts = new Map();
const nativeErrors = [];
for (const diagnostic of report.diagnostics ?? []) {
  if (
    typeof diagnostic.code === "string" &&
    diagnostic.code.startsWith("anti-slop(")
  ) {
    counts.set(diagnostic.code, (counts.get(diagnostic.code) ?? 0) + 1);
  } else if (diagnostic.severity === "error") {
    nativeErrors.push(diagnostic);
  }
}

const regressions = [];
for (const [rule, count] of counts) {
  const ceiling = baseline[rule];
  if (typeof ceiling !== "number" || count > ceiling) {
    regressions.push({ rule, count, ceiling: ceiling ?? 0 });
  }
}

const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
process.stdout.write(
  `Anti-slop ratchet: ${total} inherited findings across ${counts.size} rules.\n`,
);

if (nativeErrors.length > 0 || regressions.length > 0) {
  for (const { rule, count, ceiling } of regressions) {
    process.stderr.write(`${rule}: ${count} exceeds baseline ${ceiling}.\n`);
  }
  if (nativeErrors.length > 0) {
    process.stderr.write(`${nativeErrors.length} non-baselined Oxlint errors.\n`);
  }
  process.exit(1);
}
