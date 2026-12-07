// Does the record deliver what it says, end to end? A person asks on the
// screen, a real agent (the buffalo CLI) does the work, and the screens tell
// the truth about it: the board agrees with each project, permissions hold,
// and looking clears what was new. Same server as clicks.mjs.
import { execFile } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { chromium } from "@playwright/test";

const run = promisify(execFile);
const BASE = process.env["RECORD_JOURNEY_URL"] ?? "http://localhost:3000";
const WEB = new URL("../../", import.meta.url).pathname;
const stamp = Date.now().toString(36);
const results = [];
const made = [];

async function signIn() {
  const response = await fetch(
    `http://${process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "127.0.0.1:9099"}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "dev@buffaloprojects.test",
        password: "BuffaloDev1",
        returnSecureToken: true,
      }),
    },
  );
  return (await response.json()).idToken;
}
const me = await signIn();
async function api(method, path, token = me, body, extra = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({
      name,
      ok: false,
      note: String(error.message).split("\n")[0].slice(0, 240),
    });
  }
}
function expectEqual(actual, expected, what) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

// Setup, as a person and their new agent would.
const created = await api("POST", "/api/projects", me, {
  name: `Value ${stamp}`,
  line: "Checked end to end",
});
const project = created.data.project;
made.push(project.id);
const minted = await api("POST", "/api/agent-keys", me, {
  label: `runner-${stamp}`,
  scopes: ["read", "record", "loops"],
});
const runner = {
  token: minted.data.token,
  holderId: minted.data.key.holderId,
  label: minted.data.key.label,
};
await api("PUT", "/api/agent-keys/self/skills", runner.token, {
  skills: [
    {
      name: "seo-audit",
      description: "Audit search basics",
      hash: "a1b2c3d4e5f6",
      posts: [],
    },
  ],
});

const browser = await chromium.launch();
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 1000 } })
).newPage();
page.setDefaultTimeout(30_000);
page.setDefaultNavigationTimeout(60_000);
await page.goto(`${BASE}/signin?redirect=%2Fapp%2Fportfolio`);
await page.getByText("Use a password").click();
await page.locator("input[type=email]").fill("dev@buffaloprojects.test");
await page.locator("input[type=password]").fill("BuffaloDev1");
await page
  .locator("form:has(input[type=password]) button[type=submit]")
  .click();
await page.waitForURL(/app\/portfolio/u, { timeout: 60_000 });

await step(
  "redirect: /app opens the board for someone the record is open to",
  async () => {
    await page.goto(`${BASE}/app`);
    await page.waitForURL(/app\/portfolio/u);
    await page.goto(`${BASE}/app?classic`);
    if (!/\/app\?classic/u.test(page.url()))
      throw new Error(`classic went to ${page.url()}`);
  },
);

let taskLoop = "";
await step(
  "ask: a person writes a task and hands it to the agent on screen",
  async () => {
    await page.goto(`${BASE}/app/p/${project.id}`);
    const box = page.getByRole("textbox", { name: "Write on this project" });
    await box.click();
    await page.getByRole("radio", { name: "Task" }).click();
    await box.fill("Check the security headers");
    await page.getByRole("button", { name: "Record" }).click();
    await page.getByText("Task recorded").waitFor();
    await page
      .getByRole("button", { name: /Check the security headers/u })
      .click();
    await page
      .getByRole("combobox", { name: "Give to" })
      .first()
      .selectOption({ label: `Dev’s ${runner.label}` });
    await page.getByText(`Handed to Dev’s ${runner.label}`).waitFor();
    const brief = await api("GET", `/api/projects/${project.id}`);
    taskLoop = brief.data.openLoops.find(
      (l) => l.title === "Check the security headers",
    ).id;
    expectEqual(
      brief.data.openLoops.find((l) => l.id === taskLoop).assignee,
      { holderId: runner.holderId, label: runner.label },
      "assignee",
    );
  },
);

await step(
  "ask: a person runs a skill on the project from the screen",
  async () => {
    await page.getByRole("button", { name: "Run a skill" }).click();
    await page
      .getByRole("combobox", { name: "Skill and who runs it" })
      .selectOption({ label: `seo-audit · Dev’s ${runner.label}` });
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await page.getByText(/sent out/u).waitFor();
    await page.getByText("Runs here").waitFor();
  },
);

await step(
  "trust: the agent's inbox holds exactly what was handed to it",
  async () => {
    const inbox = await api("GET", "/api/projects/inbox", runner.token);
    const mine = inbox.data.items
      .filter((i) => i.projectId === project.id)
      .map((i) => (i.run ? `run:${i.run.skill}` : i.title))
      .sort();
    expectEqual(mine, ["Check the security headers", "run:seo-audit"], "inbox");
  },
);

await step(
  "trust: at Report, the agent can't take a person's own work",
  async () => {
    const [mineOnly] =
      (
        await api("POST", `/api/projects/${project.id}/events`, me, {
          events: [
            {
              clientId: `own-${stamp}`,
              kind: "task",
              title: "A person's own task",
            },
          ],
        })
      ).data.results ?? [];
    const brief = await api("GET", `/api/projects/${project.id}`);
    const own = brief.data.openLoops.find(
      (l) => l.title === "A person's own task",
    );
    const claim = await api(
      "POST",
      `/api/projects/${project.id}/loops/${own.id}`,
      runner.token,
      { action: "claim", minutes: 30 },
    );
    expectEqual(claim.status, 403, "claim at Report");
    void mineOnly;
  },
);

let cli = "";
await step(
  "value: the real buffalo CLI does the work as that agent",
  async () => {
    const empty = mkdtempSync(join(tmpdir(), "bp-work-"));
    const out = await run(
      "mise",
      [
        "exec",
        "--",
        "pnpm",
        "exec",
        "tsx",
        "../cli/src/index.ts",
        "work",
        "--remote",
        BASE,
        "--roots",
        empty,
        "--timeout",
        "2",
        "--agent",
        "printf 'Looked at it.\\nRESULT: pass: all present\\n'",
      ],
      {
        cwd: WEB,
        env: { ...process.env, BUFFALO_TOKEN: runner.token },
        timeout: 240_000,
      },
    ).catch((error) => ({
      stdout: error.stdout ?? "",
      stderr: `${error.stderr ?? ""}\n${error.message}`,
    }));
    cli = `${out.stdout}\n${out.stderr}`;
    const inbox = await api("GET", "/api/projects/inbox", runner.token);
    const left = inbox.data.items.filter((i) => i.projectId === project.id);
    if (left.length)
      throw new Error(
        `still waiting: ${left.map((i) => i.title).join(", ")}\n${cli.slice(-400)}`,
      );
  },
);

await step("truth: the project page shows what the agent did", async () => {
  await page.goto(`${BASE}/app/p/${project.id}`);
  await page.getByText("SEO audit", { exact: true }).waitFor();
  await page.getByText("all present").first().waitFor();
  await page.getByText(/2 done this week/u).waitFor();
  const work = await page
    .locator("section[aria-labelledby=work] li")
    .allInnerTexts();
  if (work.some((w) => /security headers/u.test(w)))
    throw new Error("the handed task is still open");
  if ((await page.getByText("Runs here").count()) > 0)
    throw new Error("the finished run still shows as running");
});

await step("truth: the board row agrees with the project page", async () => {
  await page.goto(`${BASE}/app/portfolio`);
  const row = page.locator("tbody tr", {
    has: page.locator(`a[data-row-link="${project.id}"]`),
  });
  await row.waitFor();
  const text = await row.innerText();
  if (!/All pass/u.test(text))
    throw new Error(`health on the board: ${text.replace(/\s+/gu, " ")}`);
  const brief = await api("GET", `/api/projects/${project.id}`);
  const open = brief.data.openLoops.filter(
    (l) => l.needs === "any" && !l.run,
  ).length;
  const shown = Number(
    (
      await row
        .locator("td[data-col=work] [class*=figure]")
        .first()
        .innerText()
        .catch(() => "0")
    ).trim() || 0,
  );
  expectEqual(shown, open, "open work on the board vs the project");
});

await step(
  "truth: every board row's open work and condition match its project",
  async () => {
    const rows = await page.locator("a[data-row-link]").evaluateAll((links) =>
      links.slice(0, 6).map((a) => {
        const tr = a.closest("tr");
        return {
          id: a.getAttribute("data-row-link"),
          work:
            tr.querySelector("td[data-col=work] [class*=figure]")
              ?.textContent ?? "0",
          condition:
            tr.querySelector("td[data-col=condition]")?.textContent ?? "",
        };
      }),
    );
    for (const r of rows) {
      const brief = await api("GET", `/api/projects/${r.id}`);
      const open = brief.data.openLoops.filter(
        (l) => l.needs === "any" && !l.run,
      ).length;
      const shown = Number(r.work.trim() || 0);
      if (shown !== open)
        throw new Error(
          `${brief.data.project.name}: board says ${shown}, project has ${open}`,
        );
      const asks = brief.data.openLoops.some((l) => l.needs === "person");
      if (asks !== /Your call/u.test(r.condition))
        throw new Error(
          `${brief.data.project.name}: condition ${r.condition} with asks=${asks}`,
        );
    }
  },
);

await step(
  "truth: opening a project clears what's new on its row",
  async () => {
    await page.goto(`${BASE}/app/p/${project.id}`);
    await page.waitForTimeout(3500);
    await page.goto(`${BASE}/app/portfolio`);
    const row = page.locator("tbody tr", {
      has: page.locator(`a[data-row-link="${project.id}"]`),
    });
    await row.waitFor();
    const change = await row.locator("td[data-col=change]").innerText();
    if (!/Nothing new/u.test(change))
      throw new Error(`after looking: ${change}`);
  },
);

let briefVersion = 0;
await step(
  "rules: an agent reads the brief, proposes a line, and only a person keeps it",
  async () => {
    const md = await fetch(
      `${BASE}/api/projects/${project.id}/brief?format=md`,
      {
        headers: { authorization: `Bearer ${runner.token}` },
      },
    );
    briefVersion = Number(md.headers.get("x-buffalo-brief"));
    const text = await md.text();
    if (!/## What you may touch/u.test(text))
      throw new Error(`no boundaries in: ${text.slice(0, 200)}`);
    const proposed = await api(
      "POST",
      `/api/projects/${project.id}/brief`,
      runner.token,
      {
        op: "propose",
        section: "problem",
        text: "Owners can't see what agents may touch",
        reason: "From the journey",
      },
    );
    expectEqual(proposed.status, 200, "propose");
    const kept = await api(
      "POST",
      `/api/projects/${project.id}/brief`,
      runner.token,
      {
        op: "write",
        section: "problem",
        text: "An agent writing its own rules",
      },
    );
    expectEqual(kept.status, 403, "agent write");
    const line = proposed.data.project.brief.lines.find(
      (l) => l.state === "proposed",
    );
    const accepted = await api(
      "POST",
      `/api/projects/${project.id}/brief`,
      me,
      {
        op: "accept",
        lineId: line.id,
      },
    );
    expectEqual(
      accepted.data.project.brief.version,
      briefVersion + 1,
      "version after accept",
    );
  },
);

await step(
  "rules: an agent on an older brief is turned away until it reads again",
  async () => {
    const note = (id) => ({
      events: [
        { clientId: `${id}-${stamp}`, kind: "note", title: "Checked headers" },
      ],
    });
    const stale = await api(
      "POST",
      `/api/projects/${project.id}/events`,
      runner.token,
      note("old"),
      {
        "x-buffalo-brief": String(briefVersion),
      },
    );
    expectEqual(stale.status, 409, "write from the old brief");
    const fresh = await api(
      "POST",
      `/api/projects/${project.id}/events`,
      runner.token,
      note("new"),
      {
        "x-buffalo-brief": String(briefVersion + 1),
      },
    );
    expectEqual(fresh.status, 200, "write from the current brief");
  },
);

await step(
  "rules: Never can't even be asked for; Ask first waits for a person",
  async () => {
    const never = await api(
      "POST",
      `/api/projects/${project.id}/events`,
      runner.token,
      {
        events: [
          {
            clientId: `users-${stamp}`,
            kind: "request",
            title: "Export every user",
            data: { surface: "users" },
          },
        ],
      },
    );
    expectEqual(never.status, 403, "asking for a Never surface");
    const asked = await api(
      "POST",
      `/api/projects/${project.id}/events`,
      runner.token,
      {
        events: [
          {
            clientId: `outreach-${stamp}`,
            kind: "request",
            title: "Email the pilot family about the fix",
            data: {
              surface: "outreach",
              preview: "https://example.com/preview",
            },
          },
        ],
      },
    );
    expectEqual(asked.status, 200, "asking for an Ask-first surface");
    const loopId = asked.data.results[0].loopId;
    const self = await api(
      "POST",
      `/api/projects/${project.id}/loops/${loopId}`,
      runner.token,
      {
        action: "close",
        outcome: "done",
      },
    );
    expectEqual(self.status, 403, "an agent approving itself");
    await page.goto(`${BASE}/app/p/${project.id}`);
    const ask = page
      .locator("main")
      .getByText("Email the pilot family about the fix");
    await ask.waitFor();
    await page
      .locator("main")
      .getByRole("button", { name: "Approve" })
      .first()
      .click();
    await page
      .locator("main")
      .getByText("Email the pilot family about the fix")
      .waitFor({ state: "detached" })
      .catch(() => undefined);
    const brief = await api("GET", `/api/projects/${project.id}`);
    if (brief.data.openLoops.some((l) => l.id === loopId))
      throw new Error("the request is still open after Approve");
    if (
      !brief.data.recent.some(
        (e) => e.title === "Approved: Email the pilot family about the fix",
      )
    ) {
      throw new Error("no Approved decision in History");
    }
  },
);

await step(
  "wake: handing work to an agent wakes its long read at once",
  async () => {
    const start = await api(
      "GET",
      "/api/projects/signals?wait=0",
      runner.token,
    );
    const cursor = start.data.cursor;
    const waiting = api(
      "GET",
      `/api/projects/signals?since=${encodeURIComponent(cursor)}&wait=20`,
      runner.token,
    );
    const begun = Date.now();
    await api("POST", `/api/projects/${project.id}/events`, me, {
      events: [
        {
          clientId: `wake-${stamp}`,
          kind: "task",
          title: "Check robots.txt",
          data: {
            assignee: { holderId: runner.holderId, label: runner.label },
          },
        },
      ],
    });
    const woke = await waiting;
    const kinds = (woke.data.signals ?? []).map((signal) => signal.kind);
    if (!kinds.includes("handed"))
      throw new Error(`woke with ${JSON.stringify(woke.data).slice(0, 200)}`);
    if (Date.now() - begun > 15_000)
      throw new Error("the read waited out its timeout instead of waking");
  },
);

await step(
  "chain: an agent's finished hop hands the next hop the result",
  async () => {
    const started = await api(
      "POST",
      `/api/projects/${project.id}/pipelines`,
      me,
      {
        title: "Draft the pilot email",
        clientId: `chain-${stamp}`,
        hops: [
          { to: { holderId: runner.holderId, label: runner.label } },
          { to: { holderId: runner.holderId, label: null } },
        ],
      },
    );
    expectEqual(started.status, 200, "start a chain");
    let brief = await api("GET", `/api/projects/${project.id}`);
    const first = brief.data.openLoops.find(
      (l) =>
        l.assignee?.label === runner.label &&
        /Draft the pilot email/u.test(l.title),
    );
    if (!first) throw new Error("hop 1 was not handed to the agent");
    await api("POST", `/api/projects/${project.id}/events`, runner.token, {
      events: [
        {
          clientId: `draft-${stamp}`,
          kind: "note",
          title: "Draft: three lines, one ask",
        },
      ],
    });
    const closed = await api(
      "POST",
      `/api/projects/${project.id}/loops/${first.id}`,
      runner.token,
      {
        action: "close",
        outcome: "done",
      },
    );
    expectEqual(closed.status, 200, "agent closes its hop");
    brief = await api("GET", `/api/projects/${project.id}`);
    const second = brief.data.openLoops.find(
      (l) =>
        l.assignee?.holderId === runner.holderId &&
        l.assignee?.label === null &&
        l.id !== first.id,
    );
    if (!second) throw new Error("hop 2 never reached the person");
  },
);

// Tidy: the agent goes, the project is archived.
await api("DELETE", `/api/agent-keys?id=${minted.data.key.id}`);
for (const id of made) {
  const brief = await api("GET", `/api/projects/${id}`);
  await api("PATCH", `/api/projects/${id}`, me, {
    expectedRevision: brief.data.project.revision,
    status: "archived",
  });
}

console.log(
  `\nvalue: ${results.filter((r) => r.ok).length}/${results.length}\n`,
);
for (const r of results)
  console.log(
    `${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.note ? `\n      ${r.note}` : ""}`,
  );
if (results.some((r) => !r.ok)) console.log(`\nCLI said:\n${cli.slice(-1500)}`);
await browser.close();
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
