import { builtinModules } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE_EXTENSIONS = new Set([".js", ".cjs", ".mjs", ".ts", ".tsx"]);
const RESOLVABLE_EXTENSIONS = ["", ".ts", ".tsx", ".js", ".mjs", ".cjs"];

const CORE_ALLOWED_DEPENDENCIES = new Set([
  "@buffalo/density",
  "@buffalo/projectmd",
  "@buffalo/schema",
]);

const NODE_BUILTINS = new Set([
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
]);

const CORE_IO_GLOBALS = [
  ["core-ambient-io", /\bfetch\s*\(/u, "fetch"],
  ["core-ambient-io", /\bWebSocket\s*\(/u, "WebSocket"],
  ["core-ambient-io", /\bXMLHttpRequest\s*\(/u, "XMLHttpRequest"],
  ["core-ambient-io", /\bEventSource\s*\(/u, "EventSource"],
  ["core-environment-access", /\bprocess\s*\.\s*env\b/u, "process.env"],
  ["core-ambient-io", /\b(?:localStorage|sessionStorage|indexedDB|caches)\b/u, "browser storage"],
  ["core-environment-access", /\b(?:Deno|Bun)\s*\./u, "runtime environment"],
];

const OPPORTUNITY_BOUNDARY_PATTERNS = [
  /^apps\/web\/app\/api\/opportunities\//u,
  /^apps\/web\/app\/api\/targets\//u,
  /^apps\/web\/scripts\/generate-opportunities-data\.mjs$/u,
  /^apps\/web\/src\/data\/buffalo-opportunities\.ts$/u,
  /^apps\/web\/src\/lib\/opportunityFreshness\.ts$/u,
  /^apps\/web\/src\/lib\/targets\.ts$/u,
  /^apps\/web\/src\/lib\/__tests__\/(?:opportunityFreshness|targets)\.test\.ts$/u,
];

const LEGACY_TARGET_ENDPOINT_FILES = new Set([
  "apps/web/app/api/opportunities/route.ts",
  "apps/web/app/api/targets/__tests__/route.test.ts",
  "apps/web/app/api/targets/route.ts",
  "apps/web/scripts/assert-launch-surface.mjs",
  "apps/web/src/lib/targets.ts",
]);

const RETIRED_PRODUCT_PATHS = [
  /^apps\/web\/app\/api\/admin\/counts\//u,
  /^apps\/web\/app\/api\/artifacts\/synthesis\//u,
  /^apps\/web\/app\/api\/builder\/me\/metrics\//u,
  /^apps\/web\/app\/api\/builder\/(?:presence|work-events)\//u,
  /^apps\/web\/app\/api\/og\/synthesis\//u,
  /^apps\/web\/src\/lib\/(?:presenceBus|synthesisInput)\.ts$/u,
  /^apps\/web\/src\/services\/(?:rawWorkEventService|synthesisService)\.ts$/u,
  /^apps\/web\/src\/types\/synthesis\.ts$/u,
];

const RETIRED_ENDPOINTS = [
  "/api/admin/counts",
  "/api/artifacts/synthesis",
  "/api/builder/me/metrics",
  "/api/builder/presence",
  "/api/builder/work-events",
  "/api/og/synthesis",
];

const RETIRED_STORAGE_REFERENCES = new Map([
  [
    "builderSearchIndex",
    new Set([
      "apps/web/scripts/delete-legacy-accounts.ts",
      "apps/web/src/services/__tests__/accountDeletionService.test.ts",
      "apps/web/src/services/accountDeletionService.ts",
      "apps/web/src/test/integration/firestore.retired-ops.rules.test.ts",
    ]),
  ],
  [
    "rawWorkEvents",
    new Set([
      "apps/web/scripts/delete-legacy-accounts.ts",
      "apps/web/src/services/__tests__/accountDeletionService.test.ts",
      "apps/web/src/services/accountDeletionService.ts",
      "apps/web/src/test/integration/firestore.retired-ops.rules.test.ts",
    ]),
  ],
]);

function normalizePath(path) {
  return path.split(sep).join("/");
}

async function sourceFiles(root, directory) {
  const absolute = join(root, directory);
  let entries;
  try {
    entries = await readdir(absolute, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === "object" && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    if (
      entry.name === "node_modules" ||
      entry.name === "dist" ||
      entry.name === "coverage" ||
      entry.name.startsWith(".next")
    ) {
      continue;
    }
    const child = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(root, child)));
    } else if (SOURCE_EXTENSIONS.has(extname(entry.name))) {
      files.push(normalizePath(child));
    }
  }
  return files;
}

export function extractModuleSpecifiers(source) {
  const specifiers = new Set();
  const staticImport = /\b(?:import|export)\s+(?:type\s+)?(?:[^"'`;]*?\s+from\s*)?["']([^"']+)["']/gu;
  const callImport = /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/gu;

  for (const pattern of [staticImport, callImport]) {
    for (const match of source.matchAll(pattern)) {
      if (match[1]) {
        specifiers.add(match[1]);
      }
    }
  }
  return [...specifiers];
}

function isOpportunityBoundaryFile(path) {
  return OPPORTUNITY_BOUNDARY_PATTERNS.some((pattern) => pattern.test(path));
}

function resolveLocalSpecifier(importer, specifier, fileSet) {
  let base;
  if (specifier.startsWith("@/")) {
    base = `apps/web/src/${specifier.slice(2)}`;
  } else if (specifier.startsWith(".")) {
    base = normalizePath(join(dirname(importer), specifier));
  } else {
    return null;
  }

  for (const extension of RESOLVABLE_EXTENSIONS) {
    const candidate = `${base}${extension}`;
    if (fileSet.has(candidate)) {
      return candidate;
    }
    const indexCandidate = `${base}/index${extension || ".ts"}`;
    if (fileSet.has(indexCandidate)) {
      return indexCandidate;
    }
  }
  return null;
}

function violation(code, file, message) {
  return { code, file, message };
}

async function checkCore(root, files) {
  const violations = [];
  const packagePath = "packages/core/package.json";
  let packageJson;
  try {
    packageJson = JSON.parse(await readFile(join(root, packagePath), "utf8"));
  } catch (error) {
    violations.push(
      violation("core-package-json", packagePath, `could not read package manifest: ${error.message}`),
    );
    return violations;
  }

  for (const dependency of Object.keys(packageJson.dependencies ?? {})) {
    if (!CORE_ALLOWED_DEPENDENCIES.has(dependency)) {
      violations.push(
        violation(
          "core-infrastructure-dependency",
          packagePath,
          `@buffalo/core may depend only on its approved pure workspace packages; found ${dependency}`,
        ),
      );
    }
  }

  for (const file of files.filter(
    (candidate) =>
      candidate.startsWith("packages/core/src/") &&
      !/\.(?:test|spec)\.[^.]+$/u.test(candidate),
  )) {
    const source = await readFile(join(root, file), "utf8");
    for (const specifier of extractModuleSpecifiers(source)) {
      if (specifier.startsWith(".")) {
        continue;
      }
      if (NODE_BUILTINS.has(specifier) || !CORE_ALLOWED_DEPENDENCIES.has(specifier)) {
        violations.push(
          violation(
            "core-infrastructure-import",
            file,
            `@buffalo/core cannot import infrastructure or I/O dependency ${specifier}`,
          ),
        );
      }
    }

    for (const [code, pattern, label] of CORE_IO_GLOBALS) {
      if (pattern.test(source)) {
        violations.push(
          violation(code, file, `@buffalo/core cannot access ${label}; pass pure data into the domain instead`),
        );
      }
    }
  }

  return violations;
}

async function checkOpportunityContainment(root, files) {
  const violations = [];
  const fileSet = new Set(files);

  for (const file of files) {
    const source = await readFile(join(root, file), "utf8");
    const inBoundary = isOpportunityBoundaryFile(file);

    if (
      /(?:^|\/)[^/]*(?:opportunit(?:y|ies)|targets?)[^/]*\.(?:[cm]?js|tsx?)$/iu.test(file) &&
      !inBoundary
    ) {
      violations.push(
        violation(
          "opportunity-boundary-filename",
          file,
          "Opportunity/Target compatibility code must stay in the explicit bounded-probe files",
        ),
      );
    }

    if (!inBoundary && /\b(?:interface|type|class|enum)\s+(?:Opportunity|Target)\b/u.test(source)) {
      violations.push(
        violation(
          "opportunity-domain-declaration",
          file,
          "canonical code cannot declare generic Opportunity or Target domain types",
        ),
      );
    }

    if (source.includes("/api/targets") && !LEGACY_TARGET_ENDPOINT_FILES.has(file)) {
      violations.push(
        violation(
          "legacy-target-endpoint",
          file,
          "new callers must use /api/opportunities; /api/targets is a contained compatibility alias",
        ),
      );
    }

    if (inBoundary) {
      continue;
    }

    for (const specifier of extractModuleSpecifiers(source)) {
      const importedFile = resolveLocalSpecifier(file, specifier, fileSet);
      if (importedFile && isOpportunityBoundaryFile(importedFile)) {
        violations.push(
          violation(
            "opportunity-boundary-import",
            file,
            `canonical code cannot depend on bounded Opportunity/Target module ${importedFile}`,
          ),
        );
      }
    }
  }

  return violations;
}

async function checkRetiredProductSurfaces(root, files) {
  const violations = [];

  for (const file of files) {
    if (RETIRED_PRODUCT_PATHS.some((pattern) => pattern.test(file))) {
      violations.push(
        violation(
          "retired-product-path",
          file,
          "this retired product surface requires a new architecture decision before it can return",
        ),
      );
      continue;
    }

    const source = await readFile(join(root, file), "utf8");
    for (const endpoint of RETIRED_ENDPOINTS) {
      if (source.includes(endpoint)) {
        violations.push(
          violation(
            "retired-product-endpoint",
            file,
            `code cannot call the retired endpoint ${endpoint}`,
          ),
        );
      }
    }

    for (const [collection, allowedFiles] of RETIRED_STORAGE_REFERENCES) {
      if (source.includes(collection) && !allowedFiles.has(file)) {
        violations.push(
          violation(
            "retired-storage-owner",
            file,
            `${collection} is retained only for explicit account deletion and data-retention work`,
          ),
        );
      }
    }

    if (/\b(?:interface|type|class|enum)\s+RawWorkEvent\b/u.test(source)) {
      violations.push(
        violation(
          "retired-raw-work-event-domain",
          file,
          "WorkEntry owns work provenance and idempotency; RawWorkEvent cannot return as a parallel ledger",
        ),
      );
    }
  }

  return violations;
}

export async function collectArchitectureViolations(root = process.cwd()) {
  const absoluteRoot = resolve(root);
  const files = [
    ...(await sourceFiles(absoluteRoot, "apps")),
    ...(await sourceFiles(absoluteRoot, "packages")),
  ].sort();
  return [
    ...(await checkCore(absoluteRoot, files)),
    ...(await checkOpportunityContainment(absoluteRoot, files)),
    ...(await checkRetiredProductSurfaces(absoluteRoot, files)),
  ].sort((a, b) => a.file.localeCompare(b.file) || a.code.localeCompare(b.code));
}

export async function runArchitectureCheck(root = process.cwd()) {
  const violations = await collectArchitectureViolations(root);
  if (violations.length === 0) {
    return 0;
  }

  console.error("Architecture boundary violations:\n");
  for (const item of violations) {
    console.error(`- ${item.file}: [${item.code}] ${item.message}`);
  }
  return 1;
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : null;
if (invokedPath === import.meta.url) {
  process.exitCode = await runArchitectureCheck(process.cwd());
}
