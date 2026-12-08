import productionCompositionPolicy from "../apps/web/src/composition/architecturePolicy.json" with { type: "json" };
import packageArchitecturePolicy from "../packages/architecture-policy.json" with { type: "json" };
import { builtinModules } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE_EXTENSIONS = new Set([".js", ".cjs", ".mjs", ".ts", ".tsx"]);

const CORE_ALLOWED_DEPENDENCIES = new Set([
  "@buffalo/density",
  "@buffalo/projectmd",
  "@buffalo/schema",
]);

const NODE_BUILTINS = new Set([
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
]);

const SHARED_PACKAGE_PURE_PACKAGES = new Map([
  ["@buffalo/module-contracts", "packages/module-contracts"],
  ["@buffalo/projection-contracts", "packages/projection-contracts"],
  ["@buffalo/capability-runtime", "packages/capability-runtime"],
  ["@buffalo/surface-runtime", "packages/surface-runtime"],
]);

const SHARED_PACKAGE_ALLOWED_PACKAGE_DEPENDENCIES = new Map([
  ["@buffalo/module-contracts", new Set()],
  ["@buffalo/projection-contracts", new Set()],
  ["@buffalo/capability-runtime", new Set(["@buffalo/module-contracts"])],
  ["@buffalo/surface-runtime", new Set(["@buffalo/module-contracts"])],
]);

const SHARED_PACKAGE_PRODUCTION_COMPOSITION = new Map(productionCompositionPolicy);

const APP_PACKAGE_SPECIFIER_PATTERNS = [
  /^(?:@buffalo\/(?:web|cli|mcp)|buffalo-projects(?:-mcp)?)(?:\/|$)/u,
];

const REACT_SPECIFIER_PATTERN =
  /^(?:react|react-dom|@types\/react|@types\/react-dom|@buffalo\/ui)(?:\/|$)/u;

// These packages either own a runtime, persistence, transport, or framework
// boundary. Pure contracts and runtimes may depend on other pure packages,
// but must not pull one of these implementation boundaries inward.
const INFRASTRUCTURE_SPECIFIER_PATTERNS = [
  /^(?:@firebase|firebase|firebase-admin)(?:\/|$)/u,
  /^(?:@next|next)(?:\/|$)/u,
  /^(?:@vercel|@google-cloud|@aws-sdk|@azure|@supabase)(?:\/|$)/u,
  /^(?:axios|express|fastify|hono|koa|socket\.io|undici|ws)(?:\/|$)/u,
  /^(?:@prisma|prisma|drizzle-orm|knex|mongodb|mongoose|mysql2|pg|redis|sequelize|typeorm|ioredis)(?:\/|$)/u,
];

const KERNEL_CONTRACT_PATH_PATTERNS = [
  /^packages\/(?:core|kernel|contracts|module-contracts|projection-contracts|schema)(?:\/|$)/u,
  /^packages\/[^/]+\/src\/(?:kernel|contracts)(?:\/|$)/u,
];

const DOMAIN_PACKAGE_EXCLUSIONS = new Set(
  packageArchitecturePolicy.nonDomainPackages,
);

// Mixed-read workflows and interface folders sit above the record-owning domains.
const WEB_APPLICATION_LAYERS = new Set([
  "composition",
  "queries",
  "surfaces",
  "adapters",
  "distribution",
  "map",
  "profile",
  "record",
  "embeds",
  "intelligence",
  "next-steps",
  "alerts",
  // The email door composes auth with every module's intent handler.
  "emailDoor",
]);
const WEB_DOMAIN_OWNERS = new Set([
  "domain",
  "domains",
  "modules",
  "builders",
  "jobs",
  "events",
  "procurement",
  "permits",
  "funding",
  "training",
  "place",
  "places",
  "organization",
  "organizations",
  "space",
  "spaces",
  "cohort",
  "cohorts",
  "agentDelegation",
  "agentSkills",
  "auth",
  "buildCycles",
  "buildSeason",
  "connections",
  "building",
  "changes",
  "discovery",
  "exhibits",
  "inbox",
  "opportunityActions",
  "ops",
  "presence",
  "projectAsks",
  "projectEngagements",
  "projectImport",
  "projectModel",
  "projectRecord",
  "projects",
  "publicRecords",
  "regionalDiscovery",
  "reports",
  "searchNotifications",
  "shipped",
  "triage",
  "vouches",
  "weeklyProduction",
  "exchanges",
  "teams",
  "interest",
  "wants",
  "background",
  "papers",
  "doors",
  "notices",
  "calls",
  "waitlist",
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
  /^apps\/(?:web|cli|mcp)\/src\/(?:services|builders|projects|stores|storage|persistence|repositories?|database|db|data)(?:\/|\.|$)/u,
  /^apps\/web\/src\/lib\/(?:firebase|firestore|storage|persistence|repositories?|database|db)(?:\/|\.|$)/u,
  /^apps\/web\/app\/api(?:\/|$)/u,
];

const CORE_IO_GLOBALS = [
  ["core-ambient-io", /\bfetch\s*\(/u, "fetch"],
  ["core-ambient-io", /\bWebSocket\s*\(/u, "WebSocket"],
  ["core-ambient-io", /\bXMLHttpRequest\s*\(/u, "XMLHttpRequest"],
  ["core-ambient-io", /\bEventSource\s*\(/u, "EventSource"],
  ["core-environment-access", /\bprocess\s*\.\s*env\b/u, "process.env"],
  [
    "core-ambient-io",
    /\b(?:localStorage|sessionStorage|indexedDB|caches)\b/u,
    "browser storage",
  ],
  ["core-environment-access", /\b(?:Deno|Bun)\s*\./u, "runtime environment"],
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

const CANONICAL_RECORD_ASSERTION_OWNERS = new Map([
  ["Builder", new Set(["apps/web/src/domain/builderHydration.ts"])],
  [
    "Project",
    new Set([
      "apps/web/src/projects/persistence.ts",
      "apps/web/src/projects/repository.ts",
    ]),
  ],
  ["Vouch", new Set(["apps/web/src/vouches/vouchService.ts"])],
]);

const PROJECT_STORAGE_OWNERS = new Set([
  "apps/web/src/projects/repository.ts",
  "apps/web/src/builders/deletion.ts",
  "apps/web/src/projects/invites.ts",
  "apps/web/src/projects/service.ts",
  "apps/web/src/vouches/vouchService.ts",
  "apps/web/src/projects/workEntries.ts",
]);

const VOUCH_STORAGE_OWNERS = new Set(["apps/web/src/vouches/vouchService.ts"]);

// The profiles beta waitlist: its store, and account deletion by uid.
const WAITLIST_STORAGE_OWNERS = new Set([
  "apps/web/src/waitlist/store.ts",
  "apps/web/src/builders/deletion.ts",
]);

// The project record's collections belong to its stores alone: store.ts, and
// one named store per capability (recipeStore.ts, watchStore.ts, ...) built on
// store.ts's helpers. Routes, tests and scripts go through their functions.
const PROJECT_RECORD_STORAGE_OWNER =
  /^apps\/web\/src\/projectRecord\/(?:store|[a-z][A-Za-z]*Store)\.ts$/u;
const PROJECT_RECORD_COLLECTION_PATTERN =
  /["'`](?:projectRecords|recordSources|recordEvents|recordLoops|recordLatest|recordState|recordSourceKeys|recordAgentKeys|recordCursors|recordInbox|recordRuns|recordBriefReads|recordRecipes|recordWatches|recordSignals|recordOutcomes|recordPipelines|recordOAuthClients|recordOAuthCodes)["'`]/u;

const MCP_RAW_FETCH_OWNERS = new Set([
  "apps/mcp/src/hosted.ts",
  "apps/mcp/src/smoke.ts",
]);

// These authenticated owner endpoints intentionally return a newly issued
// link credential as a sibling of their already-redacted domain object. No
// other JSON response may serialize the stored credential directly.
const LINK_TOKEN_RESPONSE_ALLOWLIST = new Set([
  "apps/web/app/api/builder/me/privacy/route.ts",
  "apps/web/app/api/builder/projects/[projectId]/route.ts",
  "apps/web/app/api/builder/projects/route.ts",
]);

const RETIRED_STORAGE_REFERENCES = new Map([
  [
    "discoveryEvents",
    new Set([
      "apps/web/scripts/wipe-all-accounts.ts",
      "apps/web/src/builders/__tests__/accountDeletionService.test.ts",
      "apps/web/src/builders/deletion.ts",
    ]),
  ],
  [
    "invite_events",
    new Set([
      "apps/web/scripts/delete-legacy-accounts.ts",
      "apps/web/src/builders/__tests__/accountDeletionService.test.ts",
      "apps/web/src/builders/deletion.ts",
    ]),
  ],
  [
    "proof_clicks",
    new Set([
      "apps/web/scripts/wipe-all-accounts.ts",
      "apps/web/scripts/delete-legacy-accounts.ts",
      "apps/web/src/builders/__tests__/accountDeletionService.test.ts",
      "apps/web/src/builders/deletion.ts",
    ]),
  ],
  [
    "builderSearchIndex",
    new Set([
      "apps/web/scripts/wipe-all-accounts.ts",
      "apps/web/scripts/delete-legacy-accounts.ts",
      "apps/web/src/builders/__tests__/accountDeletionService.test.ts",
      "apps/web/src/builders/deletion.ts",
      "apps/web/src/test/integration/firestore.retired-ops.rules.test.ts",
    ]),
  ],
  [
    "rawWorkEvents",
    new Set([
      "apps/web/scripts/wipe-all-accounts.ts",
      "apps/web/scripts/delete-legacy-accounts.ts",
      "apps/web/src/builders/__tests__/accountDeletionService.test.ts",
      "apps/web/src/builders/deletion.ts",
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

function isReactSpecifier(specifier) {
  return REACT_SPECIFIER_PATTERN.test(specifier);
}

function isInfrastructureSpecifier(specifier) {
  return (
    NODE_BUILTINS.has(specifier) ||
    INFRASTRUCTURE_SPECIFIER_PATTERNS.some((pattern) => pattern.test(specifier))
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

function isDomainModuleFile(path) {
  if (isTestOrScriptFile(path)) {
    return false;
  }

  const webOwner = /^apps\/web\/src\/([^/]+)\//u.exec(path)?.[1];
  if (webOwner && WEB_APPLICATION_LAYERS.has(webOwner)) {
    return false;
  }
  if (webOwner && WEB_DOMAIN_OWNERS.has(webOwner)) {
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

async function checkCore(root, files) {
  const violations = [];
  const packagePath = "packages/core/package.json";
  let packageJson;
  try {
    packageJson = JSON.parse(await readFile(join(root, packagePath), "utf8"));
  } catch (error) {
    violations.push(
      violation(
        "core-package-json",
        packagePath,
        `could not read package manifest: ${error.message}`,
      ),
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
      if (
        NODE_BUILTINS.has(specifier) ||
        !CORE_ALLOWED_DEPENDENCIES.has(specifier)
      ) {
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
          violation(
            code,
            file,
            `@buffalo/core cannot access ${label}; pass pure data into the domain instead`,
          ),
        );
      }
    }
  }

  return violations;
}

function purePackageFiles(files, directory) {
  return files.filter((file) => isUnderPath(file, directory));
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

function purePackageViolation(code, packageName, file, detail) {
  return violation(code, file, `${packageName} must remain pure: ${detail}`);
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

function runtimeStorageViolation(file, imported) {
  return violation(
    "runtime-app-storage-import",
    file,
    `surface and capability runtimes cannot reach application storage or adapters; found ${imported}`,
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

function isMapRendererFile(path) {
  return isUnderPath(path, "apps/web/src/map") && !isTestOrScriptFile(path);
}

async function checkSharedPackageBoundaries(root, files) {
  const violations = [];

  for (const [packageName, directory] of SHARED_PACKAGE_PURE_PACKAGES) {
    const packagePath = `${directory}/package.json`;
    let packageJson = null;
    try {
      packageJson = JSON.parse(await readFile(join(root, packagePath), "utf8"));
    } catch (error) {
      if (!error || error.code !== "ENOENT") {
        violations.push(
          violation(
            "pure-package-json",
            packagePath,
            `could not read ${packageName} manifest: ${error.message}`,
          ),
        );
      }
    }

    for (const dependency of packageDependencies(packageJson)) {
      const allowedWorkspaceDependencies =
        SHARED_PACKAGE_ALLOWED_PACKAGE_DEPENDENCIES.get(packageName) ?? new Set();
      if (
        dependency.startsWith("@buffalo/") &&
        !allowedWorkspaceDependencies.has(dependency)
      ) {
        violations.push(
          purePackageViolation(
            "pure-package-dependency-direction",
            packageName,
            packagePath,
            `workspace dependency ${dependency} points against the shared-package dependency direction`,
          ),
        );
      }
      if (isReactSpecifier(dependency)) {
        violations.push(
          purePackageViolation(
            "pure-package-react-dependency",
            packageName,
            packagePath,
            `React dependency ${dependency} is not allowed`,
          ),
        );
      } else if (isInfrastructureSpecifier(dependency)) {
        violations.push(
          purePackageViolation(
            "pure-package-infrastructure-dependency",
            packageName,
            packagePath,
            `infrastructure dependency ${dependency} is not allowed`,
          ),
        );
      } else if (isAppPackageSpecifier(dependency)) {
        if (isKernelOrContractsFile(directory)) {
          violations.push(kernelContractsAppViolation(packagePath, dependency));
        } else {
          violations.push(runtimeStorageViolation(packagePath, dependency));
        }
      }
    }

    for (const file of purePackageFiles(files, directory)) {
      if (isTestOrScriptFile(file)) {
        continue;
      }
      const source = await readFile(join(root, file), "utf8");

      for (const [code, pattern, label] of CORE_IO_GLOBALS) {
        if (pattern.test(source)) {
          violations.push(
            purePackageViolation(
              code === "core-environment-access"
                ? "pure-package-environment-access"
                : "pure-package-ambient-io",
              packageName,
              file,
              `ambient access to ${label} is not allowed; pass explicit data or an injected capability`,
            ),
          );
        }
      }

      for (const specifier of extractModuleSpecifiers(source)) {
        const importedPath = importedPathForSpecifier(root, file, specifier);

        if (isReactSpecifier(specifier)) {
          violations.push(
            purePackageViolation(
              "pure-package-react-import",
              packageName,
              file,
              `React import ${specifier} is not allowed`,
            ),
          );
        } else if (isInfrastructureSpecifier(specifier)) {
          violations.push(
            purePackageViolation(
              "pure-package-infrastructure-import",
              packageName,
              file,
              `infrastructure import ${specifier} is not allowed`,
            ),
          );
        }

        if (isKernelOrContractsFile(file)) {
          if (
            (importedPath && isUnderPath(importedPath, "apps")) ||
            isAppPackageSpecifier(specifier)
          ) {
            violations.push(
              kernelContractsAppViolation(file, importedPath ?? specifier),
            );
          }
        }

        if (
          importedPath &&
          isAppStoragePath(importedPath) &&
          (packageName === "@buffalo/capability-runtime" ||
            packageName === "@buffalo/surface-runtime")
        ) {
          violations.push(runtimeStorageViolation(file, importedPath));
        }
        if (
          isAppPackageSpecifier(specifier) &&
          (packageName === "@buffalo/capability-runtime" ||
            packageName === "@buffalo/surface-runtime")
        ) {
          violations.push(runtimeStorageViolation(file, specifier));
        }
      }
    }
  }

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
          isUnderPath(importedPath, "apps/web/src/map") ||
          isUnderPath(importedPath, "apps/web/src/surfaces") ||
          importedPath === "apps/web/src/composition/runtime.ts" ||
          specifier === "@/composition/runtime" ||
          isDistributionAdapterPath(importedPath)
        ) {
          violations.push(
            queryBoundaryViolation(
              "query-interface-import",
              file,
              importedPath,
            ),
          );
        }
        if (
          isUnderPath(importedPath, "apps/web/src/services") ||
          isUnderPath(importedPath, "apps/web/src/projects") ||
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
          !(
            file === "apps/web/src/map/compactPay.ts" &&
            [
              "apps/web/src/jobs/listingTrust",
              "apps/web/src/jobs/listingTrust.ts",
            ].includes(importedPath)
          )
        ) {
          violations.push(
            violation(
              "map-query-bypass",
              file,
              `Map is a renderer over query projections and cannot import ${importedPath}`,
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
      const importsSurfaceRuntime =
        matchesPackageSpecifier(specifier, "@buffalo/surface-runtime") ||
        (importedPath && isUnderPath(importedPath, "packages/surface-runtime"));
      if (importsSurfaceRuntime) {
        violations.push(
          domainBoundaryViolation(
            "domain-surface-runtime-import",
            file,
            importedPath ?? specifier,
          ),
        );
      }

      const importsCompositionRoot =
        (importedPath &&
          isUnderPath(importedPath, "apps/web/src/composition")) ||
        specifier === "@/composition" ||
        specifier.startsWith("@/composition/");
      if (importsCompositionRoot) {
        violations.push(
          domainBoundaryViolation(
            "domain-composition-root-import",
            file,
            importedPath ?? specifier,
          ),
        );
      }

      const importsAuthoredSurface =
        (importedPath && isUnderPath(importedPath, "apps/web/src/surfaces")) ||
        specifier === "@/surfaces" ||
        specifier.startsWith("@/surfaces/");
      if (importsAuthoredSurface) {
        violations.push(
          domainBoundaryViolation(
            "domain-authored-surface-import",
            file,
            importedPath ?? specifier,
          ),
        );
      }

      const importsQueryLayer =
        (importedPath && isUnderPath(importedPath, "apps/web/src/queries")) ||
        specifier === "@/queries" ||
        specifier.startsWith("@/queries/");
      if (importsQueryLayer) {
        violations.push(
          domainBoundaryViolation(
            "domain-query-layer-import",
            file,
            importedPath ?? specifier,
          ),
        );
      }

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
      const from = required.from ?? contract.from ?? "@/composition/runtime";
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
        if (matchesPackageSpecifier(dependency, "@buffalo/surface-runtime")) {
          violations.push(
            domainBoundaryViolation(
              "domain-surface-runtime-import",
              packagePath,
              dependency,
            ),
          );
        }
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
    if (SHARED_PACKAGE_PURE_PACKAGES.has(`@buffalo/${packageDir.split("/").pop()}`)) {
      continue;
    }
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

// Shared web components (L1 primitives, L3 patterns) sit under every feature:
// they compose each other and infrastructure, never a feature or a domain.
const SHARED_COMPONENT_DIRECTORIES = [
  "apps/web/src/components/ui",
  "apps/web/src/components/patterns",
];

async function checkSharedComponentLayers(root, files) {
  const violations = [];

  for (const file of files) {
    if (
      isTestOrScriptFile(file) ||
      !SHARED_COMPONENT_DIRECTORIES.some((directory) =>
        isUnderPath(file, directory),
      )
    ) {
      continue;
    }
    const source = await readFile(join(root, file), "utf8");
    for (const specifier of extractModuleSpecifiers(source)) {
      const imported = resolveImportPath(root, file, specifier);
      const owner = imported
        ? /^apps\/web\/src\/([^/]+)\//u.exec(imported)?.[1]
        : undefined;
      if (
        owner &&
        (WEB_APPLICATION_LAYERS.has(owner) || WEB_DOMAIN_OWNERS.has(owner))
      ) {
        violations.push(
          violation(
            "shared-component-layer",
            file,
            `shared components cannot import ${imported}; take what it needs as props or move the shared part into components/, lib/ or icons/`,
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

async function checkCanonicalRecordBoundaries(root, files) {
  const violations = [];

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
    if (touchesProjectStorage && !PROJECT_STORAGE_OWNERS.has(file)) {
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
      !VOUCH_STORAGE_OWNERS.has(file)
    ) {
      violations.push(
        violation(
          "vouch-storage-owner",
          file,
          "Vouch storage access must stay in vouchService or the explicit admin moderation routes",
        ),
      );
    }

    if (
      /["'`]waitlistEntries["'`]/u.test(source) &&
      !WAITLIST_STORAGE_OWNERS.has(file)
    ) {
      violations.push(
        violation(
          "waitlist-storage-owner",
          file,
          "Waitlist storage access must stay in src/waitlist/store.ts; call its functions instead",
        ),
      );
    }

    if (
      PROJECT_RECORD_COLLECTION_PATTERN.test(source) &&
      !PROJECT_RECORD_STORAGE_OWNER.test(file)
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

export async function collectArchitectureViolations(root = process.cwd()) {
  const absoluteRoot = resolve(root);
  const files = [
    ...(await sourceFiles(absoluteRoot, "apps")),
    ...(await sourceFiles(absoluteRoot, "packages")),
  ].sort();
  return [
    ...(await checkCore(absoluteRoot, files)),
    ...(await checkSharedPackageBoundaries(absoluteRoot, files)),
    ...(await checkPersistenceBoundary(absoluteRoot, files)),
    ...(await checkSharedComponentLayers(absoluteRoot, files)),
    ...(await checkCanonicalRecordBoundaries(absoluteRoot, files)),
    ...(await checkOpportunityContainment(absoluteRoot, files)),
    ...(await checkRetiredProductSurfaces(absoluteRoot, files)),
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
