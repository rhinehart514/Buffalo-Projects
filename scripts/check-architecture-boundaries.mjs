import productionCompositionPolicy from "../apps/web/src/composition/architecturePolicy.json" with { type: "json" };
import packageArchitecturePolicy from "../packages/architecture-policy.json" with { type: "json" };
import { evidenceWrites } from "./evidence-writes.mjs";
import { readdir, readFile } from "node:fs/promises";
import {
  basename,
  dirname,
  extname,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE_EXTENSIONS = new Set([".js", ".cjs", ".mjs", ".ts", ".tsx"]);

const SHARED_PACKAGE_PRODUCTION_COMPOSITION = new Map(
  productionCompositionPolicy,
);

const APP_PACKAGE_SPECIFIER_PATTERNS = [
  /^(?:@buffalo\/(?:web|cli|mcp)|buffalo-projects(?:-mcp)?)(?:\/|$)/u,
];

const KERNEL_CONTRACT_PATH_PATTERNS = [
  /^packages\/(?:core|kernel|contracts|schema)(?:\/|$)/u,
  /^packages\/[^/]+\/src\/(?:kernel|contracts)(?:\/|$)/u,
];

const DOMAIN_PACKAGE_EXCLUSIONS = new Set(
  packageArchitecturePolicy.nonDomainPackages,
);

// Every folder in apps/web/src, lowest first. A file imports only its own folder
// and folders above it in this list, so folders can never form a circle again:
// checkWebFolderOrder holds that, and checkWebFolderRegistry holds that every
// folder is here once and has a row in docs/architecture.md. To use something
// from a folder further down, move the shared part up, or take it as an input
// from the caller.
const WEB_LAYERS = [
  // Shared plumbing and shared UI with no domain of its own.
  [
    "infrastructure",
    [
      "types",
      "tokens",
      "styles",
      "fonts",
      "utils",
      "time",
      "domain",
      "lib",
      "data",
      "services",
      "icons",
      "stores",
      "components",
    ],
  ],
  // Facts and identities several domains share.
  [
    "domains",
    [
      // What a capability is and how one is called; every domain may define one.
      "kernel",
      "record",
      "places",
      "publicData",
      "changes",
      "ops",
      "publicRecords",
      "builders",
      "emailDoor",
      // What an Organization says about itself, its jobs and its events. Jobs
      // and Events read it, so it sits below them.
      "organizationRecord",
      "jobs",
      "events",
      "funding",
      "selling",
      "exchanges",
      "organizations",
      "census",
      "incubator",
      "interest",
      "reports",
      "releases",
      "listings",
      "projectRecord",
      "presence",
      "teams",
      "inbox",
      "triage",
    ],
  ],
  // Reads and workflows that need several domains, and the screens over them.
  [
    "application",
    [
      // What somebody's plain words ask for, and what is here for it.
      "intent",
      "queries",
      "surfaces",
      "search",
      "demand",
      // Everything open here, whatever kind; saves, plans and matching read it.
      "openings",
      "plan",
      "next-steps",
      "alerts",
      "notices",
      "searchNotifications",
      "week",
      "scout",
      "composition",
      "saved",
      "embeds",
      "citations",
      // The list of capabilities, so it sits below every domain that has one.
      "capabilities",
      "account",
      "profile",
      "shell",
      "map",
      // Everything open here and everything a person is making, on one screen.
      "whole",
      "adapters",
    ],
  ],
  // Fixtures, stories and middleware tests may read anything.
  ["harness", ["cosmos", "middleware", "test"]],
];
const WEB_FOLDER_ORDER = WEB_LAYERS.flatMap(([, folders]) => folders);
const WEB_FOLDER_RANK = new Map(
  WEB_FOLDER_ORDER.map((folder, index) => [folder, index]),
);
const WEB_DOMAIN_OWNERS = new Set(
  WEB_LAYERS.find(([layer]) => layer === "domains")[1],
);

// These domains learn about a person's projects only through the record's two
// read doors; none reads its stores or keeps a copy.
const PROJECT_RECORD_READERS = ["exchanges", "presence", "next-steps"];
const PROJECT_RECORD_READ_DOORS = new Set([
  "apps/web/src/projectRecord/owned",
  "apps/web/src/projectRecord/publicRead",
]);

const DOMAIN_SOURCE_PATH_PATTERNS = [
  /^packages\/(?:modules|domains)\/[^/]+\/(?:src\/)?/u,
];

const DISTRIBUTION_ADAPTER_PATH_PATTERNS = [
  /^apps\/(?:cli|mcp)(?:\/|$)/u,
  /^apps\/web\/app(?:\/|$)/u,
  /^apps\/web\/src\/(?:adapters?|distribution(?:-adapters?)?)(?:\/|$)/u,
];

const APP_STORAGE_PATH_PATTERNS = [
  /^apps\/(?:web|cli|mcp)\/src\/(?:services|builders|stores|storage|persistence|repositories?|database|db|data)(?:\/|\.|$)/u,
  /^apps\/web\/src\/lib\/(?:firebase|firestore|storage|persistence|repositories?|database|db)(?:\/|\.|$)/u,
  /^apps\/web\/app\/api(?:\/|$)/u,
];

const RETIRED_PRODUCT_PATHS = [
  /^apps\/web\/app\/api\/analytics\/clicks\//u,
  /^apps\/web\/app\/api\/admin\/counts\//u,
  /^apps\/web\/app\/api\/artifacts\/synthesis\//u,
  /^apps\/web\/app\/api\/builder\/me\/metrics\//u,
  /^apps\/web\/app\/api\/builder\/vouches\//u,
  /^apps\/web\/app\/api\/builder\/(?:presence|work-events)\//u,
  /^apps\/web\/app\/api\/builders\/batch\//u,
  /^apps\/web\/app\/api\/github\/(?:repos|sync)\//u,
  /^apps\/web\/app\/api\/og\/synthesis\//u,
  /^apps\/web\/app\/api\/unlock\//u,
  /^apps\/web\/app\/unlock\//u,
  /^apps\/web\/src\/lib\/(?:presenceBus|synthesisInput)\.ts$/u,
  /^apps\/web\/src\/lib\/trackClick\.ts$/u,
  /^apps\/web\/src\/services\/(?:discoveryAnalyticsService|githubStatsService|inviteAnalyticsService|rawWorkEventService|synthesisService)\.ts$/u,
  /^apps\/web\/src\/types\/synthesis\.ts$/u,
];

const RETIRED_ENDPOINTS = [
  "/api/analytics/clicks",
  "/api/admin/counts",
  "/api/artifacts/synthesis",
  "/api/builder/me/metrics",
  "/api/builder/vouches",
  "/api/builder/presence",
  "/api/builder/work-events",
  "/api/builders/batch",
  "/api/github/repos",
  "/api/github/sync",
  "/api/og/synthesis",
  "/api/unlock",
];

const RETIRED_GITHUB_SYNC_PATTERN =
  /\b(?:createWorkEntriesFromCommits|createWorkEntriesFromReleases|fetchGitHubStats)\b/u;

/**
 * The retired Project store, Vouches and the waitlist keep their stored rows,
 * and only account deletion by uid may touch them.
 */
const ACCOUNT_DELETION = "apps/web/src/account/deletion.ts";

const CANONICAL_RECORD_ASSERTION_OWNERS = new Map([
  ["Builder", new Set(["apps/web/src/domain/builderHydration.ts"])],
  // The retired Project store's data stays; no code hydrates it any more.
  ["Project", new Set()],
  ["Vouch", new Set([ACCOUNT_DELETION])],
]);

// The project record's collections belong to its stores alone: store.ts, and
// one named store per capability (signalStore.ts, oauthStore.ts, ...) built on
// store.ts's helpers. Routes, tests and scripts go through their functions.
const PROJECT_RECORD_STORAGE_OWNER =
  /^apps\/web\/src\/projectRecord\/(?:store|[a-z][A-Za-z]*Store)\.ts$/u;
/** The only file that writes a project's events, sources and source facts. */
const PROJECT_EVIDENCE_WRITER = "apps/web/src/projectRecord/evidenceStore.ts";
/** Says what account deletion does with each record collection, by name. */
const RECORD_PERSONAL_DATA = "apps/web/src/account/recordPersonalData.ts";
/**
 * A collection name as a store writes it: `recordHandoffs`, `projectRecords`.
 * Read from the stores themselves, so a new collection is guarded the day it
 * is added.
 */
const PROJECT_RECORD_COLLECTION_LITERAL =
  /["'`](projectRecords|record[A-Z][A-Za-z]*)["'`]/gu;

async function projectRecordCollections(root, files) {
  const names = new Set();
  for (const file of files) {
    if (!PROJECT_RECORD_STORAGE_OWNER.test(file)) continue;
    const source = await readFile(join(root, file), "utf8");
    for (const [, name] of source.matchAll(PROJECT_RECORD_COLLECTION_LITERAL)) {
      names.add(name);
    }
  }
  return names;
}

const MCP_RAW_FETCH_OWNERS = new Set(["apps/mcp/src/hosted.ts"]);

// These authenticated owner endpoints intentionally return a newly issued
// link credential as a sibling of their already-redacted domain object. No
// other JSON response may serialize the stored credential directly.
const LINK_TOKEN_RESPONSE_ALLOWLIST = new Set([
  "apps/web/app/api/builder/me/privacy/route.ts",
]);

/** Collections with no product left; their stored rows wait for deletion. */
const RETIRED_COLLECTIONS = [
  "discoveryEvents",
  "invite_events",
  "proof_clicks",
  "builderSearchIndex",
  "rawWorkEvents",
  "projectExchanges",
];
/** Who may still name one: account deletion, its tests and the reset script. */
const RETIRED_COLLECTION_OWNERS = new Set([
  ACCOUNT_DELETION,
  "apps/web/src/account/__tests__/accountDeletionService.test.ts",
  "apps/web/scripts/delete-legacy-accounts.ts",
  "apps/web/tests/building/deletion.integration.test.ts",
]);

/** Every file excused from a rule by name. Each must exist. */
const EXCUSED_FILES = new Set([
  ...[...CANONICAL_RECORD_ASSERTION_OWNERS.values()].flatMap((owners) => [
    ...owners,
  ]),
  ...RETIRED_COLLECTION_OWNERS,
  RECORD_PERSONAL_DATA,
  ...MCP_RAW_FETCH_OWNERS,
  ...LINK_TOKEN_RESPONSE_ALLOWLIST,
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
    if (error?.code === "ENOENT") {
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
  const staticImport =
    /\b(?:import|export)\s+(?:type\s+)?(?:[^"'`;]*?\s+from\s*)?["']([^"']+)["']/gu;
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

function namedImportsFrom(source, specifier) {
  const names = new Set();
  const namedImport =
    /^[\t ]*import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']([^"']+)["']/gmu;
  for (const match of source.matchAll(namedImport)) {
    if (match[2] !== specifier) continue;
    for (const binding of (match[1] ?? "").split(",")) {
      const imported = binding
        .trim()
        .replace(/^type\s+/u, "")
        .split(/\s+as\s+/u)[0];
      if (imported) names.add(imported);
    }
  }
  return names;
}

function isTestOrScriptFile(path) {
  return (
    path.includes("/scripts/") ||
    path.includes("/__tests__/") ||
    path.includes("/src/test/") ||
    /\.(?:test|spec)\.[^.]+$/u.test(path)
  );
}

function isProductionSourceFile(path) {
  return !isTestOrScriptFile(path);
}

function isUnderPath(path, directory) {
  return path === directory || path.startsWith(`${directory}/`);
}

function matchesPackageSpecifier(specifier, packageName) {
  return specifier === packageName || specifier.startsWith(`${packageName}/`);
}

function isAppPackageSpecifier(specifier) {
  return APP_PACKAGE_SPECIFIER_PATTERNS.some((pattern) =>
    pattern.test(specifier),
  );
}

function isKernelOrContractsFile(path) {
  return KERNEL_CONTRACT_PATH_PATTERNS.some((pattern) => pattern.test(path));
}

function isKernelOrContractsPackageDirectory(directory) {
  return (
    directory !== null &&
    KERNEL_CONTRACT_PATH_PATTERNS.some((pattern) =>
      pattern.test(`${directory}/src/index.ts`),
    )
  );
}

function packageDirectory(path) {
  const nestedMatch = /^packages\/(modules|domains)\/([^/]+)(?:\/|$)/u.exec(
    path,
  );
  if (nestedMatch) {
    return `packages/${nestedMatch[1]}/${nestedMatch[2]}`;
  }
  const match = /^packages\/([^/]+)(?:\/|$)/u.exec(path);
  return match ? `packages/${match[1]}` : null;
}

/** The apps/web/src folder a path is in, or null. */
function webFolder(path) {
  return /^apps\/web\/src\/([^/]+)\//u.exec(path)?.[1] ?? null;
}

function isDomainModuleFile(path) {
  if (isTestOrScriptFile(path)) {
    return false;
  }

  if (WEB_DOMAIN_OWNERS.has(webFolder(path))) {
    return true;
  }

  if (DOMAIN_SOURCE_PATH_PATTERNS.some((pattern) => pattern.test(path))) {
    return true;
  }

  const directory = packageDirectory(path);
  return (
    directory !== null &&
    !DOMAIN_PACKAGE_EXCLUSIONS.has(directory) &&
    isUnderPath(path, `${directory}/src`)
  );
}

function isDistributionAdapterPath(path) {
  return DISTRIBUTION_ADAPTER_PATH_PATTERNS.some((pattern) =>
    pattern.test(path),
  );
}

function isAppStoragePath(path) {
  return APP_STORAGE_PATH_PATTERNS.some((pattern) => pattern.test(path));
}

function resolveImportPath(root, importer, specifier) {
  let base;
  if (specifier.startsWith("@/")) {
    base = join("apps/web/src", specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    base = join(dirname(importer), specifier);
  } else {
    return null;
  }

  return normalizePath(relative(root, resolve(root, base)));
}

function violation(code, file, message) {
  return { code, file, message };
}

function jsonSerializationArguments(source, root, file) {
  const helperNames = new Set(["jsonResponse", "buildJson"]);
  const helperCalls = new Set(helperNames);
  const imports = /\bimport\s+([^;]*?)\s+from\s+["']([^"']+)["']/gu;
  for (const match of source.matchAll(imports)) {
    const importedPath = resolveImportPath(root, file, match[2]);
    if (
      !/^apps\/web\/src\/lib\/http\/response(?:\.[cm]?[jt]s)?$/u.test(
        importedPath ?? "",
      )
    )
      continue;
    const namespace = /\*\s+as\s+([\w$]+)/u.exec(match[1]);
    if (namespace) {
      for (const name of helperNames)
        helperCalls.add(`${namespace[1]}.${name}`);
    }
    const named = /\{([^}]*)\}/u.exec(match[1]);
    for (const binding of (named?.[1] ?? "").split(",")) {
      const [name, alias = name] = binding.trim().split(/\s+as\s+/u);
      if (helperNames.has(name)) helperCalls.add(alias);
    }
  }
  const argumentsList = [];
  const helpers = [...helperCalls]
    .map((name) =>
      name
        .replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")
        .replace(/\\\./gu, "\\s*\\.\\s*"),
    )
    .join("|");
  const callPattern = new RegExp(
    `(?<![\\w$])(?:(?:NextResponse|Response)\\s*\\.\\s*json|JSON\\s*\\.\\s*stringify|${helpers})\\s*\\(`,
    "gu",
  );

  for (const match of source.matchAll(callPattern)) {
    let depth = 1;
    let index = (match.index ?? 0) + match[0].length;
    const start = index;
    let quote = null;
    let escaped = false;
    let lineComment = false;
    let blockComment = false;

    for (; index < source.length; index += 1) {
      const character = source[index];
      const next = source[index + 1];

      if (lineComment) {
        if (character === "\n") {
          lineComment = false;
        }
        continue;
      }
      if (blockComment) {
        if (character === "*" && next === "/") {
          blockComment = false;
          index += 1;
        }
        continue;
      }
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
      if (character === "/" && next === "/") {
        lineComment = true;
        index += 1;
        continue;
      }
      if (character === "/" && next === "*") {
        blockComment = true;
        index += 1;
        continue;
      }
      if (character === '"' || character === "'" || character === "`") {
        quote = character;
        continue;
      }
      if (character === "(") {
        depth += 1;
      } else if (character === ")") {
        depth -= 1;
        if (depth === 0) {
          argumentsList.push(source.slice(start, index));
          break;
        }
      }
    }
  }

  return argumentsList;
}

function directlySerializesShareToken(source, root, file) {
  const directProperty =
    /(?:^|[,{]\s*)(?:["']shareToken["']|shareToken)\s*(?::|,|\})/u;
  return jsonSerializationArguments(source, root, file).some((value) =>
    directProperty.test(value),
  );
}

function packageDependencies(packageJson) {
  return [
    "dependencies",
    "optionalDependencies",
    "peerDependencies",
    "devDependencies",
  ].flatMap((field) => Object.keys(packageJson?.[field] ?? {}));
}

function isDomainPackageDirectory(directory) {
  return directory !== null && !DOMAIN_PACKAGE_EXCLUSIONS.has(directory);
}

function importedPathForSpecifier(root, importer, specifier) {
  return resolveImportPath(root, importer, specifier);
}

function kernelContractsAppViolation(file, imported) {
  return violation(
    "kernel-contracts-app-import",
    file,
    `kernel and contract code cannot import application code; found ${imported}`,
  );
}

function domainBoundaryViolation(code, file, imported) {
  return violation(
    code,
    file,
    `domain modules cannot import ${imported}; compose through contracts and the application composition root`,
  );
}

function surfaceStorageViolation(file, imported) {
  return violation(
    "surface-app-storage-import",
    file,
    `authored surfaces cannot reach application storage or services; receive normalized behavior through composition contracts instead of ${imported}`,
  );
}

function queryBoundaryViolation(code, file, imported) {
  return violation(
    code,
    file,
    `query projections cannot depend on interface renderers, distribution adapters, or private application state; found ${imported}`,
  );
}

function isQueryLayerFile(path) {
  return isUnderPath(path, "apps/web/src/queries") && !isTestOrScriptFile(path);
}

// Pure constants and identity functions (no storage, no imports beyond time/
// and zod) the Map may read straight from a domain.
const MAP_PURE_DOMAIN_IMPORTS = new Set([
  "apps/web/src/incubator/openCohort",
  "apps/web/src/incubator/weeklyNight",
  "apps/web/src/jobs/shortPay",
  "apps/web/src/publicData/organizationIdentity",
  "apps/web/src/publicData/placeResolver",
]);

function isMapRendererFile(path) {
  return isUnderPath(path, "apps/web/src/map") && !isTestOrScriptFile(path);
}

async function checkSharedPackageBoundaries(root, files) {
  const violations = [];

  for (const file of files) {
    if (!isProductionSourceFile(file)) {
      continue;
    }
    const source = await readFile(join(root, file), "utf8");

    if (isKernelOrContractsFile(file)) {
      for (const specifier of extractModuleSpecifiers(source)) {
        const importedPath = importedPathForSpecifier(root, file, specifier);
        if (
          (importedPath && isUnderPath(importedPath, "apps")) ||
          isAppPackageSpecifier(specifier)
        ) {
          violations.push(
            kernelContractsAppViolation(file, importedPath ?? specifier),
          );
        }
      }
    }

    if (isUnderPath(file, "apps/web/src/surfaces")) {
      for (const specifier of extractModuleSpecifiers(source)) {
        const importedPath = importedPathForSpecifier(root, file, specifier);
        if (importedPath && isAppStoragePath(importedPath)) {
          violations.push(surfaceStorageViolation(file, importedPath));
        }
      }
    }

    if (isQueryLayerFile(file)) {
      for (const specifier of extractModuleSpecifiers(source)) {
        const importedPath = importedPathForSpecifier(root, file, specifier);
        if (!importedPath) continue;
        if (
          isUnderPath(importedPath, "apps/web/src/services") ||
          isUnderPath(importedPath, "apps/web/src/stores") ||
          isUnderPath(importedPath, "apps/web/app/api")
        ) {
          violations.push(
            queryBoundaryViolation(
              "query-private-state-import",
              file,
              importedPath,
            ),
          );
        }
      }
    }

    if (isMapRendererFile(file)) {
      for (const specifier of extractModuleSpecifiers(source)) {
        const importedPath = importedPathForSpecifier(root, file, specifier);
        if (
          importedPath &&
          (isDomainModuleFile(importedPath) ||
            isUnderPath(importedPath, "apps/web/src/composition")) &&
          !MAP_PURE_DOMAIN_IMPORTS.has(
            importedPath.replace(/\.[cm]?[jt]sx?$/u, ""),
          )
        ) {
          violations.push(
            violation(
              "map-query-bypass",
              file,
              `Map is a renderer over query projections and cannot import ${importedPath}; read it through a query in queries/, or add a pure, storage-free module to MAP_PURE_DOMAIN_IMPORTS`,
            ),
          );
        }
      }
    }

    const recordReader = /^apps\/web\/src\/([^/]+)\//u.exec(file)?.[1];
    if (PROJECT_RECORD_READERS.includes(recordReader)) {
      for (const specifier of extractModuleSpecifiers(source)) {
        const importedPath = importedPathForSpecifier(root, file, specifier);
        const door = importedPath?.replace(/\.[cm]?[jt]sx?$/u, "");
        if (
          door &&
          isUnderPath(door, "apps/web/src/projectRecord") &&
          !PROJECT_RECORD_READ_DOORS.has(door)
        ) {
          violations.push(
            violation(
              "project-record-read-door",
              file,
              `${recordReader}/ reads the project record only through projectRecord/owned.ts or projectRecord/publicRead.ts; add what you need there instead of importing ${importedPath}`,
            ),
          );
        }
      }
    }

    if (!isDomainModuleFile(file)) {
      continue;
    }

    for (const specifier of extractModuleSpecifiers(source)) {
      const importedPath = importedPathForSpecifier(root, file, specifier);
      const importsDistributionAdapter =
        (importedPath && isDistributionAdapterPath(importedPath)) ||
        isAppPackageSpecifier(specifier);
      if (importsDistributionAdapter) {
        violations.push(
          domainBoundaryViolation(
            "domain-distribution-adapter-import",
            file,
            importedPath ?? specifier,
          ),
        );
      }
    }
  }

  for (const [file, contract] of SHARED_PACKAGE_PRODUCTION_COMPOSITION) {
    if (!files.includes(file)) {
      continue;
    }
    const source = await readFile(join(root, file), "utf8");
    for (const required of contract.required) {
      const name = required.name;
      const from = required.from ?? contract.from ?? "@/composition/objects";
      const compositionImports = namedImportsFrom(source, from);
      if (!compositionImports.has(name)) {
        violations.push(
          violation(
            "production-composition-bypass",
            file,
            `production surface must use ${name} from ${from}`,
          ),
        );
      }
    }
    for (const forbidden of contract.forbidden) {
      if (source.includes(forbidden)) {
        violations.push(
          violation(
            "production-composition-bypass",
            file,
            `production surface cannot bypass the Buffalo composition root with ${forbidden}`,
          ),
        );
      }
    }
    for (const forbiddenImport of contract.forbiddenImports ?? []) {
      const importedNames = namedImportsFrom(source, forbiddenImport.from);
      for (const name of forbiddenImport.names) {
        if (importedNames.has(name)) {
          violations.push(
            violation(
              "production-composition-bypass",
              file,
              `production surface cannot import ${name} from ${forbiddenImport.from}`,
            ),
          );
        }
      }
    }
  }

  // A package manifest is checked above only for the pure
  // packages. Domain package dependencies still need the same directional
  // guard, even when the source has no direct import yet.
  const domainPackageDirectories = new Set(
    files
      .map((file) => packageDirectory(file))
      .filter((directory) => isDomainPackageDirectory(directory)),
  );
  for (const packageDir of domainPackageDirectories) {
    const packagePath = `${packageDir}/package.json`;
    try {
      const packageJson = JSON.parse(
        await readFile(join(root, packagePath), "utf8"),
      );
      for (const dependency of packageDependencies(packageJson)) {
        if (isAppPackageSpecifier(dependency)) {
          violations.push(
            domainBoundaryViolation(
              "domain-distribution-adapter-import",
              packagePath,
              dependency,
            ),
          );
        }
      }
    } catch (error) {
      if (!error || error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  const kernelContractPackageDirectories = new Set(
    files
      .map((file) => packageDirectory(file))
      .filter((directory) => isKernelOrContractsPackageDirectory(directory)),
  );
  for (const packageDir of kernelContractPackageDirectories) {
    const packagePath = `${packageDir}/package.json`;
    try {
      const packageJson = JSON.parse(
        await readFile(join(root, packagePath), "utf8"),
      );
      for (const dependency of packageDependencies(packageJson)) {
        if (isAppPackageSpecifier(dependency)) {
          violations.push(kernelContractsAppViolation(packagePath, dependency));
        }
      }
    } catch (error) {
      if (!error || error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  return violations;
}

async function checkOpportunityContainment(root, files) {
  const violations = [];

  for (const file of files) {
    const source = await readFile(join(root, file), "utf8");

    if (
      /(?:^|\/)[^/]*(?:opportunit(?:y|ies)|targets?)[^/]*\.(?:[cm]?js|tsx?)$/iu.test(
        file,
      )
    ) {
      violations.push(
        violation(
          "opportunity-boundary-filename",
          file,
          "generic Opportunity/Target compatibility files are retired; use a specific domain owner",
        ),
      );
    }

    if (
      /\b(?:interface|type|class|enum)\s+(?:Opportunity|Target)\b/u.test(source)
    ) {
      violations.push(
        violation(
          "opportunity-domain-declaration",
          file,
          "canonical code cannot declare generic Opportunity or Target domain types",
        ),
      );
    }

    if (source.includes("/api/targets")) {
      violations.push(
        violation(
          "legacy-target-endpoint",
          file,
          "the retired /api/targets compatibility endpoint cannot return",
        ),
      );
    }
  }

  return violations;
}

/** Folders in apps/web/src import only what sits above them in WEB_LAYERS. */
async function checkWebFolderOrder(root, files) {
  const violations = [];
  for (const file of files) {
    const folder = webFolder(file);
    if (folder === null || isTestOrScriptFile(file)) {
      continue;
    }
    const rank = WEB_FOLDER_RANK.get(folder);
    const source = await readFile(join(root, file), "utf8");
    for (const specifier of extractModuleSpecifiers(source)) {
      const imported = resolveImportPath(root, file, specifier);
      if (imported && isUnderPath(imported, "apps/web/app")) {
        violations.push(
          violation(
            "web-folder-order",
            file,
            `src never imports a route (${imported}); move the shared part into src`,
          ),
        );
        continue;
      }
      const importedRank = imported
        ? WEB_FOLDER_RANK.get(webFolder(`${imported}/`))
        : undefined;
      if (importedRank !== undefined && importedRank > rank) {
        violations.push(
          violation(
            "web-folder-order",
            file,
            `${folder}/ cannot import ${imported}, which sits below it in WEB_LAYERS; move the shared part up, or take it as an input from the caller`,
          ),
        );
      }
    }
  }
  return violations;
}

async function checkPersistenceBoundary(root, files) {
  const violations = [];

  for (const file of files) {
    if (isTestOrScriptFile(file)) {
      continue;
    }
    const source = await readFile(join(root, file), "utf8");
    for (const specifier of extractModuleSpecifiers(source)) {
      if (
        specifier === "firebase/firestore" ||
        specifier.startsWith("firebase/firestore/")
      ) {
        violations.push(
          violation(
            "production-client-firestore-import",
            file,
            "production persistence must cross the authenticated Admin SDK boundary; client Firestore imports are limited to tests and emulator scripts",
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

    for (const collection of RETIRED_COLLECTIONS) {
      if (source.includes(collection) && !RETIRED_COLLECTION_OWNERS.has(file)) {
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

    if (RETIRED_GITHUB_SYNC_PATTERN.test(source)) {
      violations.push(
        violation(
          "retired-github-sync-pipeline",
          file,
          "GitHub OAuth connect owns the current metadata import; the uncalled manual sync pipeline cannot return without a new product decision",
        ),
      );
    }
  }

  return violations;
}

// Anything kept from a project's evidence is dropped by the mark its writer
// replaces. A write around it would leave old numbers on screen all day.
async function checkEvidenceWrites(root, files) {
  const violations = [];
  for (const file of files) {
    const isTest = isTestOrScriptFile(file) && !file.includes("/scripts/");
    if (
      file === PROJECT_EVIDENCE_WRITER ||
      isTest ||
      file.includes("/tests/")
    ) {
      continue;
    }
    const source = await readFile(join(root, file), "utf8");
    for (const line of evidenceWrites(file, source)) {
      violations.push(
        violation(
          "evidence-write-skips-mark",
          file,
          `line ${line} writes a project's events, sources or source facts itself; use evidenceWriter() in ${PROJECT_EVIDENCE_WRITER}, which replaces the project's mark in the same commit`,
        ),
      );
    }
  }
  return violations;
}

async function checkCanonicalRecordBoundaries(root, files) {
  const violations = [];
  const recordCollections = await projectRecordCollections(root, files);

  for (const file of files) {
    if (isTestOrScriptFile(file)) {
      continue;
    }
    const source = await readFile(join(root, file), "utf8");

    for (const [record, owners] of CANONICAL_RECORD_ASSERTION_OWNERS) {
      if (owners.has(file)) {
        continue;
      }
      const rawAssertion = new RegExp(
        `\\bas\\s+(?:unknown\\s+as\\s+)?${record}\\b`,
        "u",
      );
      if (rawAssertion.test(source)) {
        violations.push(
          violation(
            `raw-${record.toLowerCase()}-assertion`,
            file,
            `${record} records must be hydrated by their canonical persistence-boundary owner, not asserted from raw data`,
          ),
        );
      }
    }

    if (
      !LINK_TOKEN_RESPONSE_ALLOWLIST.has(file) &&
      directlySerializesShareToken(source, root, file)
    ) {
      violations.push(
        violation(
          "direct-share-token-serialization",
          file,
          "stored shareToken credentials cannot be serialized directly outside the explicit authenticated link-token responses",
        ),
      );
    }

    const touchesProjectStorage =
      /\bprojectCollection\s*\(/u.test(source) ||
      /\.collection\s*\(\s*["']projects["']\s*\)/u.test(source);
    if (touchesProjectStorage && file !== ACCOUNT_DELETION) {
      violations.push(
        violation(
          "project-storage-owner",
          file,
          "Project subcollection access must stay in the canonical repository or an explicit aggregate mutation/deletion service",
        ),
      );
    }

    if (
      /\.collection\s*\(\s*["']vouches["']\s*\)/u.test(source) &&
      file !== ACCOUNT_DELETION
    ) {
      violations.push(
        violation(
          "vouch-storage-owner",
          file,
          "Vouches are retired; only account deletion (src/account/deletion.ts) may touch stored vouches",
        ),
      );
    }

    if (
      /["'`]waitlistEntries["'`]/u.test(source) &&
      file !== ACCOUNT_DELETION
    ) {
      violations.push(
        violation(
          "waitlist-storage-owner",
          file,
          "The waitlist is retired; only account deletion (src/account/deletion.ts) may touch waitlistEntries",
        ),
      );
    }

    if (
      !PROJECT_RECORD_STORAGE_OWNER.test(file) &&
      file !== RECORD_PERSONAL_DATA &&
      [...source.matchAll(PROJECT_RECORD_COLLECTION_LITERAL)].some(([, name]) =>
        recordCollections.has(name),
      )
    ) {
      violations.push(
        violation(
          "project-record-storage-owner",
          file,
          "Project record storage belongs to src/projectRecord/store.ts or a named *Store.ts beside it; call their functions instead",
        ),
      );
    }

    if (
      file.startsWith("apps/mcp/src/") &&
      /\bfetch\s*\(/u.test(source) &&
      !MCP_RAW_FETCH_OWNERS.has(file)
    ) {
      violations.push(
        violation(
          "mcp-raw-hosted-fetch",
          file,
          "MCP hosted requests must use hostedFetch so ambient credentials stay pinned to the configured origin and redirects are refused",
        ),
      );
    }
  }

  return violations;
}

// Data files a browser module may carry on purpose: the module that computes
// with the whole file, and nothing that only wants a constant beside it.
const BROWSER_DATA_READERS = new Map([
  [
    "apps/web/src/funding/catalog.json",
    // A project's funding route is worked out in the browser.
    new Set([
      "apps/web/src/profile/projects/Route.tsx",
      "apps/web/src/profile/projects/Wants.tsx",
    ]),
  ],
  // The new app works out what fits as someone types, and draws its own icons
  // and map. Only /new loads Door.
  ...[
    "intent/openings.json",
    "intent/rules.json",
    "whole/sky/icons.json",
    "whole/screens/map.json",
  ].map((data) => [
    `apps/web/src/${data}`,
    new Set(["apps/web/src/whole/Door.tsx"]),
  ]),
]);

function hasDirective(source, directive) {
  return new RegExp(
    `^(?:\\s|/\\*[\\s\\S]*?\\*/|//[^\\n]*\\n)*["']${directive}["']`,
    "u",
  ).test(source);
}

/** The modules a file loads when it runs; TypeScript erases type-only imports. */
function runtimeSpecifiers(source) {
  const withoutTypes = source.replace(
    /^[\t ]*(?:import|export)\s+(?:type\s+(?!from\b)[^"'`;]*?|\{(?:\s*type\s+[^,}]+,?)+\s*\}\s*)from\s*["'][^"']+["']/gmu,
    "",
  );
  return extractModuleSpecifiers(withoutTypes);
}

// A data file (.json) imported anywhere below a "use client" module is sent to
// every visitor of the pages using it, and grows with the data. The events
// snapshot once rode the site header on every page for three path strings.
async function checkBrowserData(root, files) {
  const sources = new Map();
  for (const file of files) {
    if (file.startsWith("apps/web/") && isProductionSourceFile(file)) {
      sources.set(file, await readFile(join(root, file), "utf8"));
    }
  }
  const imports = new Map();
  const importsOf = (file) => {
    if (!imports.has(file)) {
      const source = sources.get(file) ?? "";
      // A server action's body stays on the server.
      const specifiers = hasDirective(source, "use server")
        ? []
        : runtimeSpecifiers(source);
      imports.set(
        file,
        specifiers.flatMap((specifier) => {
          const path = importedPathForSpecifier(root, file, specifier);
          if (!path) return [];
          if (path.endsWith(".json")) return [path];
          const found = [
            path,
            ...[...SOURCE_EXTENSIONS].flatMap((extension) => [
              `${path}${extension}`,
              `${path}/index${extension}`,
            ]),
          ].find((candidate) => sources.has(candidate));
          return found ? [found] : [];
        }),
      );
    }
    return imports.get(file);
  };

  const clients = new Set(
    [...sources]
      .filter(([, source]) => hasDirective(source, "use client"))
      .map(([file]) => file),
  );
  const violations = [];
  for (const client of clients) {
    const cameFrom = new Map([[client, null]]);
    // Each client module answers for its own imports, so the walk stops at the
    // next one. A Map takes additions while it is being walked.
    for (const file of cameFrom.keys()) {
      if (file !== client && clients.has(file)) continue;
      for (const imported of importsOf(file)) {
        if (!cameFrom.has(imported)) cameFrom.set(imported, file);
      }
    }
    for (const data of cameFrom.keys()) {
      if (
        !data.endsWith(".json") ||
        BROWSER_DATA_READERS.get(data)?.has(client)
      ) {
        continue;
      }
      const chain = [];
      for (let at = data; at; at = cameFrom.get(at)) chain.unshift(at);
      violations.push(
        violation(
          "browser-data-import",
          client,
          `this browser module carries the whole data file ${data} to every visitor (${chain.join(" -> ")}). Move the constant or function it needs into a module that doesn't import the data (like lib/pagePaths.ts), or read the data on the server and pass what's shown as props`,
        ),
      );
    }
  }
  return violations;
}

const ARCHITECTURE_DOC = "docs/architecture.md";

async function directoryNames(root, directory) {
  const entries = await readdir(join(root, directory), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

async function pathExists(root, path) {
  try {
    await readFile(join(root, path));
    return true;
  } catch (error) {
    return error?.code === "EISDIR";
  }
}

// docs/architecture.md is the registry of apps/web/src: every folder has an
// owner row and one layer here, and every path the doc names exists. Runs only
// where the doc exists, so fixtures without it skip the registry.
async function checkWebFolderRegistry(root) {
  let doc;
  try {
    doc = await readFile(join(root, ARCHITECTURE_DOC), "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const violations = [];
  const self = "scripts/check-architecture-boundaries.mjs";
  const folders = await directoryNames(root, "apps/web/src");
  // A domain is one line, `- **Name**: owns <Owns>. Rules: <Rules>`; only
  // the owns part gives a folder an owner.
  const ownsOf = (line) =>
    /^- \*\*[^*]+\*\*: owns (.*?)\. Rules: /u.exec(line)?.[1] ?? "";
  const owned = new Set(
    doc
      .split("\n")
      .flatMap((line) => [...ownsOf(line).matchAll(/`([^`/]+)\//gu)])
      .map((match) => match[1]),
  );
  for (const folder of folders) {
    const places = WEB_FOLDER_ORDER.filter((name) => name === folder).length;
    if (places !== 1) {
      violations.push(
        violation(
          "web-folder-layer",
          self,
          `apps/web/src/${folder}/ is in WEB_LAYERS ${places} times; put it there once, below everything it imports`,
        ),
      );
    }
    if (!owned.has(folder)) {
      violations.push(
        violation(
          "web-folder-undocumented",
          ARCHITECTURE_DOC,
          `apps/web/src/${folder}/ has no owner; add \`${folder}/\` to the owns part of its domain's line`,
        ),
      );
    }
  }
  for (const folder of WEB_FOLDER_ORDER) {
    if (!folders.includes(folder)) {
      violations.push(
        violation(
          "web-folder-dead-entry",
          self,
          `WEB_LAYERS names ${folder}, which is not a folder in apps/web/src; delete the entry`,
        ),
      );
    }
  }
  for (const file of EXCUSED_FILES) {
    if (!(await pathExists(root, file))) {
      violations.push(
        violation(
          "excused-file-missing",
          self,
          `${file} is excused from a rule here and does not exist; delete the entry`,
        ),
      );
    }
  }
  // Doc paths: under apps/web/src unless they start with apps/, packages/ or
  // scripts/ (the doc's own rule). Route paths (leading /) are not files.
  for (const [, token] of doc.matchAll(/`([^`\s]+\/[^`\s]*)`/gu)) {
    if (token.startsWith("/") || token.includes("<")) continue;
    const rooted = /^(?:apps|packages|scripts)\//u.test(token)
      ? token
      : `apps/web/src/${token}`;
    const [, head, alternatives, tail] = /^(.*?)(?:\{([^}]*)\}(.*))?$/u.exec(
      rooted,
    );
    const paths = alternatives
      ? alternatives.split(",").map((part) => `${head}${part}${tail}`)
      : [rooted];
    for (const path of paths) {
      const pattern = new RegExp(
        `^${basename(path).replace(/\./gu, "\\.").replace(/\*/gu, ".*")}$`,
        "u",
      );
      const exists = path.includes("*")
        ? (await readdir(join(root, dirname(path))).catch(() => [])).some(
            (entry) => pattern.test(entry),
          )
        : await pathExists(root, path);
      if (!exists) {
        violations.push(
          violation(
            "architecture-doc-path-missing",
            ARCHITECTURE_DOC,
            `\`${token}\` resolves to ${path}, which does not exist; fix the path (apps/web/src unless it starts with apps/, packages/ or scripts/) or delete it`,
          ),
        );
      }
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
    ...(await checkSharedPackageBoundaries(absoluteRoot, files)),
    ...(await checkPersistenceBoundary(absoluteRoot, files)),
    ...(await checkWebFolderOrder(absoluteRoot, files)),
    ...(await checkCanonicalRecordBoundaries(absoluteRoot, files)),
    ...(await checkEvidenceWrites(absoluteRoot, files)),
    ...(await checkOpportunityContainment(absoluteRoot, files)),
    ...(await checkRetiredProductSurfaces(absoluteRoot, files)),
    ...(await checkBrowserData(absoluteRoot, files)),
    ...(await checkWebFolderRegistry(absoluteRoot)),
  ].sort(
    (a, b) => a.file.localeCompare(b.file) || a.code.localeCompare(b.code),
  );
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

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) {
  process.exitCode = await runArchitectureCheck(process.cwd());
}
