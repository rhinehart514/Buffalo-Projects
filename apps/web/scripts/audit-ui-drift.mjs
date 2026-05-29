import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const TARGET_DIRS = ["app", "src"];
const IGNORED_PARTS = new Set([
  ".git",
  ".next",
  "node_modules",
  "dist",
  "build",
  "coverage",
  "test-results",
  "playwright-report",
]);
const IGNORED_PATHS = [
  "src/tokens/",
  "src/styles/design-system.ts",
  "src/styles/theme.ts",
  "src/styles/globals.css",
];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".scss"]);

const checks = [
  {
    name: "hardcoded color",
    pattern:
      /(?<!&)#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\((?!var\()|\bbg-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-|\btext-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-|\bborder-(?:white|black|slate|zinc|neutral|gray|stone|amber|orange|emerald|green|blue|indigo|purple|red|pink)-/g,
  },
  {
    name: "arbitrary radius",
    pattern: /rounded-\[[^\]]+\]/g,
  },
  {
    name: "suppressed focus style",
    pattern: /focus-visible:ring-0|:focus-visible\s*\{\s*outline:\s*none/g,
  },
  {
    name: "pulsing UI affordance",
    pattern: /\banimate-(?:ping|pulse)\b/g,
  },
];

const nativeControlPattern =
  /<(?:button|input|textarea|select)\b(?=[^>]*className=)[^>]*>/g;
const GLOBALS_PATH = join(ROOT, "src/styles/globals.css");

function hasGlobalFocusCoverage() {
  const globals = readFileSync(GLOBALS_PATH, "utf8");
  return /:focus-visible\s*\{[^}]*outline:\s*2px solid/s.test(globals);
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_PARTS.has(entry)) {
      continue;
    }

    const path = join(dir, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      walk(path, files);
      continue;
    }

    const ext = path.slice(path.lastIndexOf("."));
    const rel = relative(ROOT, path);
    if (
      !EXTENSIONS.has(ext) ||
      IGNORED_PATHS.some((ignored) => rel.startsWith(ignored))
    ) {
      continue;
    }
    files.push(path);
  }
  return files;
}

const totals = new Map([
  ...checks.map((check) => [check.name, 0]),
  ["native control focus coverage missing", 0],
]);
const findings = [];
const globalFocusCoverage = hasGlobalFocusCoverage();

for (const dir of TARGET_DIRS) {
  for (const file of walk(join(ROOT, dir))) {
    const rel = relative(ROOT, file);
    const content = readFileSync(file, "utf8");
    const lines = content.split(/\r?\n/);
    for (const match of content.matchAll(nativeControlPattern)) {
      if (globalFocusCoverage) {
        continue;
      }

      totals.set(
        "native control focus coverage missing",
        (totals.get("native control focus coverage missing") ?? 0) + 1,
      );
      if (findings.length < 120) {
        const line = content.slice(0, match.index).split(/\r?\n/).length;
        findings.push({
          file: rel,
          line,
          name: "native control focus coverage missing",
          sample: match[0].replace(/\s+/g, " ").trim().slice(0, 180),
        });
      }
    }

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      for (const check of checks) {
        check.pattern.lastIndex = 0;
        const matches = line.match(check.pattern);
        if (!matches) {
          continue;
        }
        totals.set(check.name, totals.get(check.name) + matches.length);
        if (findings.length < 120) {
          findings.push({
            file: rel,
            line: index + 1,
            name: check.name,
            sample: line.trim().slice(0, 180),
          });
        }
      }
    }
  }
}

console.log("UI drift audit");
for (const [name, count] of totals.entries()) {
  console.log(`${name}: ${count}`);
}

if (findings.length > 0) {
  console.log("\nFirst findings:");
  for (const finding of findings) {
    console.log(
      `${finding.file}:${finding.line} [${finding.name}] ${finding.sample}`,
    );
  }
}
