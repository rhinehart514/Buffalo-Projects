// Runs the suites that need Firebase emulators, each on emulators of its own
// that start and stop with it. Needs Java 21.
//
//   pnpm test:rules       Firestore and Storage rules
//   pnpm test:record      the project record and account deletion
//   pnpm test:e2e:emulator  the Playwright specs tagged @emulator
//   pnpm test:emulator    the record suite, then the specs
//
// Anything after the suite goes to its runner: `pnpm test:record teams`.

import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repositoryRoot = path.resolve(webRoot, "../..");

const vitest = (config) => () => ({
  command: `pnpm exec vitest run --config ${config}`,
});

const SUITES = {
  rules: {
    project: "demo-buffalo-rules",
    only: "firestore,storage",
    run: vitest("vitest.rules.config.ts"),
  },
  record: {
    project: "demo-buffalo-record",
    only: "firestore",
    run: vitest("vitest.record-emulator.config.ts"),
    env: { RECORD_EMULATOR_PROJECT: "demo-buffalo-record" },
  },
  specs: {
    project: "demo-buffalo",
    only: "auth,firestore,storage",
    // The browser reaches the emulators at their usual ports, which nothing
    // can tell it to change, so this suite can't run beside `pnpm emulators`.
    ports: { auth: 9099, firestore: 8180, storage: 9199 },
    run: ({ port }) => ({
      command:
        // A real build: the dev server reloads a page while it first compiles
        // a route, which drops what a spec has just typed or pressed.
        "pnpm seed:emulator && pnpm seed:design && pnpm exec next build --webpack && node scripts/start-standalone.mjs --prepare && pnpm exec playwright test --project=chromium --grep @emulator --reporter=line",
      env: {
        NEXT_PUBLIC_FIREBASE_EMULATOR: "1",
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-buffalo",
        PORT: String(port),
        // The MCP route calls the site's own address, so it must be this one.
        NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
        NEXT_DIST_DIR: "node_modules/.cache/next-emulator-specs",
        PLAYWRIGHT_REUSE_EXISTING_SERVER: "0",
        PLAYWRIGHT_USE_PRODUCTION_SERVER: "1",
        // A real build counts requests under a hash, which needs a key.
        COHORT_INTEREST_ID_SECRET: "emulator-only",
      },
    }),
  },
};

/** Free loopback ports, held together so none is handed out twice. */
async function freePorts(count) {
  const servers = await Promise.all(
    Array.from(
      { length: count },
      () =>
        new Promise((resolve, reject) => {
          const server = createServer();
          server.once("error", reject);
          server.listen(0, "127.0.0.1", () => resolve(server));
        }),
    ),
  );
  const ports = servers.map((server) => server.address().port);
  await Promise.all(
    servers.map((server) => new Promise((resolve) => server.close(resolve))),
  );
  return ports;
}

/** Ctrl-C ends the whole run, not only the suite it lands on. */
let stopped = false;

async function runSuite(suite, args) {
  const directory = await mkdtemp(path.join(tmpdir(), "buffalo-emulators-"));
  try {
    const [auth, firestore, storage, hub, logging, websocket, port] =
      await freePorts(7);
    const ports = { auth, firestore, storage, ...suite.ports };
    const at = (service) => ({ host: "127.0.0.1", port: ports[service] });
    const config = path.join(directory, "firebase.json");
    // Ports and a project of its own: clearing the emulator can't erase what
    // a development emulator holds.
    await writeFile(
      config,
      JSON.stringify({
        firestore: {
          rules: path.join(repositoryRoot, "firestore.rules"),
          indexes: path.join(repositoryRoot, "firestore.indexes.json"),
        },
        storage: { rules: path.join(repositoryRoot, "storage.rules") },
        emulators: {
          auth: at("auth"),
          firestore: { ...at("firestore"), websocketPort: websocket },
          storage: at("storage"),
          hub: { host: "127.0.0.1", port: hub },
          logging: { host: "127.0.0.1", port: logging },
          ui: { enabled: false },
          singleProjectMode: true,
        },
      }),
    );
    const { command, env } = suite.run({ port });
    const quoted = args.map((arg) => `'${arg.replaceAll("'", `'\\''`)}'`);
    const child = spawn(
      "pnpm",
      [
        "exec",
        "firebase",
        "emulators:exec",
        "--config",
        config,
        "--project",
        suite.project,
        "--only",
        suite.only,
        [command, ...quoted].join(" "),
      ],
      {
        cwd: webRoot,
        stdio: "inherit",
        env: { ...process.env, ...suite.env, ...env },
      },
    );
    const stop = () => {
      stopped = true;
      child.kill("SIGTERM");
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    try {
      return await new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", (code) => resolve(code ?? 1));
      });
    } finally {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const [names = "", ...args] = process.argv.slice(2);
const picked = names.split(",");
if (!picked.every((name) => Object.hasOwn(SUITES, name))) {
  throw new Error(
    `Name a suite: ${Object.keys(SUITES).join(", ")} (or several, with commas).`,
  );
}
for (const name of picked) {
  if (stopped) break;
  // Every suite runs, so one failure never hides another.
  if ((await runSuite(SUITES[name], args)) !== 0) {
    process.exitCode = 1;
  }
}
