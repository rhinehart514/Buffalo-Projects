// The real /mcp, in this process, on made-up data: the app's own modules,
// loaded the way the unit tests load them, over an in-memory Firestore. It
// can't reach a database, a model or anybody's server, and nothing it keeps
// outlives the run.
import { globSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import { createServer as createVite, loadConfigFromFile } from "vite";

import { INDUSTRIES, NOW, PLACES, PROGRAMS, writeSnapshots } from "./world.mjs";

const WEB = fileURLToPath(new URL("../..", import.meta.url));

/** Its clock starts on the day the data is from, and runs. */
function setClock() {
  const RealDate = Date;
  const behind = RealDate.now() - RealDate.parse(NOW);
  globalThis.Date = class extends RealDate {
    constructor(...given) {
      super(...(given.length ? given : [RealDate.now() - behind]));
    }
    static now() {
      return RealDate.now() - behind;
    }
  };
}

/** The app logs a line for every call; the run prints its own. */
function quiet() {
  const { info } = console;
  console.info = (...said) =>
    String(said[0]).startsWith("[mcp-usage]") ? undefined : info(...said);
}

/** Only the inert test values: no key of the operator's reaches the app. */
function inertEnv() {
  const keep = new Set(["PATH", "HOME", "TMPDIR", "USER", "LANG", "SHELL"]);
  const mine = { ...process.env };
  for (const name of Object.keys(process.env)) {
    if (!keep.has(name) && !name.startsWith("MCP_EVAL_")) {
      delete process.env[name];
    }
  }
  Object.assign(
    process.env,
    parseEnv(readFileSync(join(WEB, ".env.test"), "utf8")),
    {
      NODE_ENV: "test",
      WHOLE_APP_OPEN: "1",
      NEXT_PUBLIC_SITE_URL: "https://buffaloprojects.com",
      JOB_REPORT_SALT: "eval",
    },
  );
  return mine;
}

/** The committed catalogs and samples, swapped for the made-up ones in `folder`. */
const madeUp = (folder) => ({
  name: "made-up-buffalo",
  enforce: "pre",
  load(id) {
    const [file] = id.split("?");
    if (file.endsWith("/src/selling/catalog.json")) {
      return JSON.stringify(PLACES);
    }
    if (file.endsWith("/src/funding/catalog.json")) {
      return JSON.stringify(PROGRAMS);
    }
    if (file.endsWith("/src/data/industry-employment.json")) {
      return JSON.stringify(INDUSTRIES);
    }
    return file.includes("/src/test/snapshots/")
      ? readFileSync(join(folder, basename(file)), "utf8")
      : null;
  },
  transform(code, id) {
    return id.endsWith("/src/test/fixtureSnapshots.ts")
      ? code.replace(
          'join(process.cwd(), "src/test/snapshots")',
          JSON.stringify(folder),
        )
      : null;
  },
});

const plainRequest = async (incoming, origin) => {
  const chunks = [];
  for await (const chunk of incoming) {
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  return new Request(new URL(incoming.url, origin), {
    method: incoming.method,
    headers: Object.entries(incoming.headers).map(([name, value]) => [
      name,
      String(value),
    ]),
    body: body.length ? body : undefined,
  });
};

/** `app/api/x/[id]/route.ts` answers `/api/x/anything`; a fixed name wins. */
function routes() {
  return globSync("app/api/**/route.ts", { cwd: WEB })
    .map((file) => {
      const names = [];
      const path = file
        .slice("app".length, -"/route.ts".length)
        .replace(/\[([^\]]+)\]/gu, (_, name) => {
          names.push(name);
          return "([^/]+)";
        });
      return { file: `/${file}`, names, path: new RegExp(`^${path}$`, "u") };
    })
    .sort((a, b) => a.names.length - b.names.length);
}

/**
 * `list` is a file holding a tools/list result to hand out instead of ours, so
 * a shorter list can be tried on real agents before it is built. The tools
 * behind it stay the real ones.
 */
export async function startFixtureServer({ list = "" } = {}) {
  const operatorEnv = inertEnv();
  setClock();
  quiet();
  const folder = mkdtempSync(join(tmpdir(), "mcp-eval-world-"));
  process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
  writeSnapshots(folder);
  const tried = list ? JSON.parse(readFileSync(list, "utf8")).tools : null;
  process.chdir(WEB);
  const { config } = await loadConfigFromFile(
    { command: "serve", mode: "test" },
    join(WEB, "vitest.config.ts"),
    undefined,
    "silent",
  );
  const vite = await createVite({
    configFile: false,
    root: WEB,
    logLevel: "error",
    appType: "custom",
    plugins: [madeUp(folder)],
    resolve: { alias: config.resolve.alias },
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const load = (path) => vite.ssrLoadModule(path);

  const { createFirestoreFixture } = await load(
    "/src/test/firestoreFixture.ts",
  );
  const { installAdminDb } = await load("/src/test/adminNetworkFixture.ts");
  const fixture = createFirestoreFixture();
  installAdminDb(fixture.db);
  const { createAgentMcpPostHandler } = await load(
    "/src/adapters/mcp/endpoint.ts",
  );
  const { createPublicMcpServer } = await load(
    "/src/adapters/mcp/publicServer.ts",
  );
  const { publicJobReporting } = await load("/src/jobs/reports/reporting.ts");
  const { mintAgentKey } = await load("/src/projectRecord/store.ts");
  const { readMine, saveMine } = await load("/src/whole/saved.ts");
  const fakes = await outsideWorld(load);

  const table = routes();
  let origin = "";
  const everyone = async () => ({ allowed: true });
  const mcp = createAgentMcpPostHandler(
    {
      limitIp: everyone,
      limit: everyone,
      baseUrl: () => origin,
      createServer: (_, who) =>
        createPublicMcpServer({
          ...fakes,
          who,
          from: "eval",
          jobs: {
            reports: { ...publicJobReporting(), limit: async () => null },
          },
          record: { canManage: false, savedList: true },
        }),
    },
    { open: true },
  );

  async function answer(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/mcp" || pathname === "/api/agent/mcp") {
      const asked =
        tried &&
        (await request
          .clone()
          .json()
          .catch(() => null));
      return asked?.method === "tools/list"
        ? Response.json({
            jsonrpc: "2.0",
            id: asked.id,
            result: { tools: tried },
          })
        : mcp(request);
    }
    for (const { file, names, path } of table) {
      const found = path.exec(pathname);
      if (found) {
        const route = await load(file);
        const params = Object.fromEntries(
          names.map((name, index) => [name, found[index + 1]]),
        );
        return (
          (await route[request.method]?.(request, {
            params: Promise.resolve(params),
          })) ?? new Response("", { status: 405 })
        );
      }
    }
    return new Response("", { status: 404 });
  }

  const http = createServer(async (incoming, outgoing) => {
    let response;
    try {
      response = await answer(await plainRequest(incoming, origin));
    } catch (error) {
      console.error(error);
      response = new Response("", { status: 500 });
    }
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });
  // This machine only.
  await new Promise((resolve) => http.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${http.address().port}`;

  let made = 0;
  return {
    origin,
    operatorEnv,
    values: fixture.values,
    /** Somebody with an account, what they said they're doing, and their agent's key. */
    async person(things = []) {
      const uid = `eval-${(made += 1)}`;
      fixture.seed(`builders/${uid}`, {
        status: "active",
        name: "Sam",
        handle: uid,
      });
      if (things.length) {
        const { empty } = await load("/src/whole/model/engine.ts");
        await saveMine(
          fixture.db,
          uid,
          { from: 0, state: { ...empty(), things } },
          new Date(),
        );
      }
      const { token } = await mintAgentKey(
        fixture.db,
        uid,
        {
          label: "Claude",
          scopes: ["read", "record", "sources", "team"],
          projectIds: null,
        },
        new Date(),
      );
      const { personGrant } = await load("/src/projectRecord/store.ts");
      return {
        uid,
        token,
        list: async () =>
          (await readMine(fixture.db, personGrant(uid))).state?.things ?? [],
      };
    },
    async stop() {
      await new Promise((resolve) => http.close(resolve));
      await vite.close();
    },
  };
}

const at = new Date(NOW).toISOString();

/** What the tools read from other people's servers, answered here instead. */
async function outsideWorld(load) {
  const { FIXTURE_FUNDING_SNAPSHOT } = await load(
    "/src/funding/federal/__fixtures__/snapshot.ts",
  );
  const { readCityRecords } = await load("/src/publicRecords/city/read.ts");
  const { searchArtsAwards } = await load("/src/publicRecords/arts.ts");
  const { socrataClient } = await load("/src/publicRecords/socrata.ts");
  const { BUFFALO_HOST, BUFFALO_ZONING } = await load(
    "/src/publicRecords/sources.ts",
  );
  const { uncachedRead } = await load("/src/publicRecords/timedRead.ts");
  const award = (year, grantee, city, project, amountUsd) => ({
    year,
    grantee,
    city,
    county: "Erie",
    program: "Dance",
    category: "General Support",
    project,
    forAnArtist: false,
    amountUsd,
    recordUrl: `https://data.ny.gov/resource/eval.json?grantee=${encodeURIComponent(grantee)}`,
  });
  return {
    // Nobody has claimed a page here; organizations come from their listings.
    organizationRepository: {
      get: async () => null,
      getBySlug: async () => null,
      list: async () => [],
      listIdentityResolutions: async () => [],
      listSourceConnections: async () => [],
    },
    federalFunding: {
      read: async () => ({
        ...FIXTURE_FUNDING_SNAPSHOT,
        checkedAt: at,
        window: { from: "2024-10-01", to: at.slice(0, 10) },
        calls: FIXTURE_FUNDING_SNAPSHOT.calls.map((call) => ({
          ...call,
          title: call.title.replace("Fixture ", ""),
          openDate: call.openDate?.replace("2026-11", "2026-10") ?? null,
        })),
      }),
    },
    publicRecords: {
      lookUp: (query) =>
        readCityRecords(query, {
          buffalo: socrataClient(
            async (url) =>
              Response.json(
                url.includes("/api/views/")
                  ? {}
                  : url.includes(BUFFALO_ZONING.id)
                    ? [{ street: "DELAWARE", hsenofr: "341", gcode: "N-1C" }]
                    : [],
              ),
            { host: BUFFALO_HOST },
          ),
          read: uncachedRead,
          optedOut: () => false,
        }),
      findAwards: async (query) =>
        searchArtsAwards(
          {
            awards: [
              award(
                2025,
                "Scajaquada Dance Collective",
                "Buffalo",
                "Winter season",
                12000,
              ),
              award(
                2024,
                "Old First Ward Steppers",
                "Buffalo",
                "Youth classes",
                6500,
              ),
            ],
            checkedAt: at,
            updatedAt: at,
          },
          query,
          () => false,
        ),
    },
    projectCheck: {
      fetcher: async (input) =>
        String(input) === "https://kilnclub.example/"
          ? new Response(
              "<html><head><title>Kiln Club</title><meta name='description' content='Book a kiln by the hour'></head><body>Book a kiln</body></html>",
              { status: 200, headers: { "Content-Type": "text/html" } },
            )
          : new Response("", { status: 404 }),
      resolve: async () => ["93.184.216.34"],
      certificateDaysLeft: async () => 40,
    },
  };
}
