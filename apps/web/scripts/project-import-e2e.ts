// End-to-end check of /app/import against a live deployment, through the same
// API-key door the CLI and personal agents use. Uses the key `buffalo login`
// stored in the OS keychain; it is never printed. Pushes your real import,
// opens and closes a share link, connects and removes an agent, and runs one
// handoff through `buffalo work` with a no-op agent (no files change).
//
//   pnpm --filter @buffalo/web exec tsx scripts/project-import-e2e.ts [--base https://buffaloprojects.com]

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { z } from "zod";

import { readAuthToken, readConfig } from "../../cli/src/cliWorkspace";
import { gridToChecks, type GridData } from "../src/projectImport/gridSeed";

const baseIndex = process.argv.indexOf("--base");
const base =
  baseIndex === -1
    ? "https://buffaloprojects.com"
    : (process.argv[baseIndex + 1] ?? "https://buffaloprojects.com");
const passed: string[] = [];
const failed: string[] = [];

function record(step: string, ok: boolean, detail: string) {
  (ok ? passed : failed).push(step);
  console.log(`${ok ? "PASS" : "FAIL"}  ${step}  (${detail})`);
}

const countSchema = z.object({ count: z.number() });
const stateSchema = z.object({
  state: z
    .object({ projects: z.array(z.object({ fullName: z.string() })) })
    .nullable(),
  checks: z.array(z.object({ repo: z.string() })),
});
const shareSchema = z.object({ url: z.string().url() });
const agentSchema = z.object({
  agent: z.object({ id: z.string() }),
  setupPrompt: z.string(),
});
const handoffSchema = z.object({
  handoff: z.object({ id: z.string(), brief: z.string() }),
});
const handoffListSchema = z.object({
  handoffs: z.array(
    z.object({
      id: z.string(),
      status: z.string(),
      claimedBy: z.string().optional(),
      result: z.object({ summary: z.string() }).optional(),
    }),
  ),
});
const workSchema = z.object({
  results: z.array(z.object({ id: z.string(), outcome: z.string() })),
});
/** Only the rendered grid has its table and a project name; titles and the 404 template don't. */
function showsGrid(page: string): boolean {
  return page.includes('role="table"') && page.includes("RodentRadar");
}

const snapshotFileSchema = z.array(
  z.object({ fullName: z.string() }).passthrough(),
);

async function main() {
  const token = await readAuthToken(await readConfig());
  if (!token) {
    throw new Error("Run `buffalo login` first");
  }
  const call = async (method: string, path: string, body?: string) => {
    const headers = new Headers({ Authorization: `Bearer ${token}` });
    const init: RequestInit = { method, headers };
    if (body) {
      headers.set("Content-Type", "application/json");
      init.body = body;
    }
    const response = await fetch(`${base}${path}`, init);
    const json: unknown = await response.json().catch(() => null);
    return { status: response.status, json };
  };

  const first = await call("GET", "/api/project-import");
  record("signed-in read", first.status === 200, `status ${first.status}`);

  const projects = snapshotFileSchema.parse(
    JSON.parse(
      readFileSync(resolve("../../output/project-import/preview.json"), "utf8"),
    ),
  );
  const login = execFileSync("gh", ["api", "user", "--jq", ".login"], {
    encoding: "utf8",
  }).trim();
  const snapshot = await call(
    "POST",
    "/api/project-import/snapshot",
    JSON.stringify({ login, projects }),
  );
  const pushed = countSchema.safeParse(snapshot.json);
  record(
    "push snapshot",
    snapshot.status === 200 &&
      pushed.success &&
      pushed.data.count === projects.length,
    `status ${snapshot.status}`,
  );

  let checksPushed = 0;
  try {
    const gridResponse = await fetch("http://192.168.1.199:8093/data", {
      signal: AbortSignal.timeout(8000),
    });
    // SAFETY: gridToChecks reads only the fields GridData names and skips any cell missing them.
    const grid = (await gridResponse.json()) as GridData;
    const checks = gridToChecks(grid, {
      rodentradar: "rhinehart514/RodentRadar",
      entryping: "36in36/entryping",
      estatesaleusa: "rhinehart514/estatesaleusa",
    });
    const put = await call(
      "PUT",
      "/api/project-import/checks",
      JSON.stringify({ checks }),
    );
    checksPushed = checks.length;
    record(
      "write grid checks",
      put.status === 200 && countSchema.safeParse(put.json).success,
      `status ${put.status}, ${checks.length} checks`,
    );
  } catch (error) {
    record(
      "write grid checks",
      false,
      error instanceof Error ? error.message : "grid unreachable",
    );
  }

  const after = stateSchema.safeParse(
    (await call("GET", "/api/project-import")).json,
  );
  record(
    "read back",
    after.success &&
      after.data.state?.projects.length === projects.length &&
      after.data.checks.length >= checksPushed,
    after.success
      ? `${after.data.state?.projects.length ?? 0} projects, ${after.data.checks.length} checks`
      : "unreadable",
  );

  const share = shareSchema.safeParse(
    (await call("POST", "/api/project-import/share")).json,
  );
  record(
    "create share link",
    share.success,
    share.success ? "link made" : "no link",
  );
  if (share.success) {
    const html = await (await fetch(share.data.url)).text();
    record(
      "share page shows the grid",
      showsGrid(html),
      "rendered for a stranger",
    );
    const off = await call("DELETE", "/api/project-import/share");
    const gone = await (await fetch(share.data.url)).text();
    record(
      "turn share off",
      off.status === 200 && !showsGrid(gone),
      "link stops showing the grid",
    );
  }

  const agent = await call(
    "POST",
    "/api/project-import/personal-agents",
    JSON.stringify({ agent: "claudia" }),
  );
  const connected = agentSchema.safeParse(agent.json);
  record(
    "connect Claudia",
    agent.status === 201 &&
      connected.success &&
      connected.data.setupPrompt.includes(
        "/api/project-import/handoffs?status=queued",
      ),
    `status ${agent.status}`,
  );
  const badHook = await call(
    "POST",
    "/api/project-import/personal-agents",
    JSON.stringify({ agent: "openclaw", webhookUrl: "https://10.0.0.5/hook" }),
  );
  record(
    "refuse private webhook",
    badHook.status === 400,
    `status ${badHook.status}`,
  );
  if (connected.success) {
    const removed = await call(
      "DELETE",
      "/api/project-import/personal-agents",
      JSON.stringify({ id: connected.data.agent.id }),
    );
    record("remove agent", removed.status === 200, `status ${removed.status}`);
  }

  const queued = await call(
    "POST",
    "/api/project-import/handoffs",
    JSON.stringify({
      repo: "rhinehart514/Buffalo-Projects",
      kind: "check",
      analysis: "smoke",
    }),
  );
  const handoff = handoffSchema.safeParse(queued.json);
  record(
    "queue a handoff",
    queued.status === 201 &&
      handoff.success &&
      handoff.data.handoff.brief.includes("## Report back"),
    `status ${queued.status}`,
  );
  if (handoff.success) {
    const id = handoff.data.handoff.id;
    const out = execFileSync(
      "node",
      [
        resolve("../cli/dist/index.js"),
        "work",
        "--json",
        "--roots",
        resolve("../../.."),
        "--agent",
        "printf 'Verdict: OK. E2E test run; no files changed.\\n'",
      ],
      { encoding: "utf8", env: { ...process.env, BUFFALO_API_URL: base } },
    );
    const work = workSchema.safeParse(JSON.parse(out.slice(out.indexOf("{"))));
    const ran = work.success
      ? work.data.results.find((entry) => entry.id === id)
      : undefined;
    record(
      "buffalo work picks it up and runs it",
      ran?.outcome === "done",
      ran?.outcome ?? "not seen",
    );
    const list = handoffListSchema.safeParse(
      (await call("GET", "/api/project-import/handoffs")).json,
    );
    const done = list.success
      ? list.data.handoffs.find((entry) => entry.id === id)
      : undefined;
    record(
      "result reported back",
      done?.status === "done" &&
        Boolean(done.result?.summary.includes("E2E test run")),
      `${done?.status} by ${done?.claimedBy}`,
    );
    const again = await call(
      "POST",
      `/api/project-import/handoffs/${id}/claim`,
      JSON.stringify({ agent: "second" }),
    );
    record(
      "can't claim finished work twice",
      again.status === 409,
      `status ${again.status}`,
    );
  }

  console.log(`\n${passed.length}/${passed.length + failed.length} passed`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
