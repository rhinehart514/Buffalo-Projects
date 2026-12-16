import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { z } from "zod";

import { projectsCardHtml } from "../src/adapters/mcp/generated/projects-card-html";

/*
 * An agent brings a builder's projects in and sets up their team with them,
 * end to end against the emulator: the real MCP route, the real projects card
 * (the bundled HTML, in a small host that forwards tools/call to a real MCP
 * client), and the real approval and join pages. Nothing is written until a
 * person says yes on Buffalo Projects.
 *
 * Needs the auth, Firestore and Storage emulators and a server started with
 * `pnpm dev:emulator` whose NEXT_PUBLIC_SITE_URL is its own origin; without
 * that, the MCP route sends every tool call to the production site. Starting
 * reads GitHub over the network.
 */

const PORT = process.env["PORT"] || "3000";
const BASE = (process.env["BASE_URL"] || `http://localhost:${PORT}`).replace(
  /\/+$/u,
  "",
);
const AUTH = "http://localhost:9099/identitytoolkit.googleapis.com/v1";
const DAY = 86_400_000;

interface Person {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly idToken: string;
}

/** The arguments a tool takes, as the MCP client types them. */
type Args = NonNullable<Parameters<Client["callTool"]>[0]["arguments"]>;

const ToolResultSchema = z.looseObject({
  content: z
    .array(z.looseObject({ type: z.string(), text: z.string().optional() }))
    .default([]),
  isError: z.boolean().optional(),
});
type ToolResult = z.infer<typeof ToolResultSchema>;

const SignUpSchema = z.looseObject({ idToken: z.string() });
const KeySchema = z.looseObject({
  token: z.string().optional(),
  secret: z.string().optional(),
  key: z.looseObject({ token: z.string().optional() }).optional(),
});
const OnboardSchema = z.looseObject({
  candidates: z.array(
    z.looseObject({
      clientId: z.string(),
      status: z.string(),
      projectId: z.string().nullish(),
    }),
  ),
  steps: z.array(z.looseObject({})),
  projects: z.array(
    z.looseObject({
      id: z.string(),
      team: z.union([z.string(), z.looseObject({})]).nullish(),
    }),
  ),
});
const TeamsSchema = z.looseObject({
  teams: z.array(z.looseObject({ id: z.string(), name: z.string() })),
});
const ProjectsSchema = z.looseObject({
  projects: z.array(
    z.looseObject({
      project: z.looseObject({ id: z.string(), name: z.string() }),
    }),
  ),
});
const JoinSchema = z.looseObject({
  join: z.looseObject({ name: z.string(), link: z.string() }),
});
const StartSchema = z.looseObject({
  results: z.array(z.looseObject({ projectId: z.string() })).min(1),
});
const AskedSchema = z.looseObject({
  asked: z.array(z.looseObject({ link: z.string() })).min(1),
});

/** Any address a tool hands back, on this server. */
const local = (url: string) => {
  const parsed = new URL(url, BASE);
  return `${BASE}${parsed.pathname}${parsed.search}${parsed.hash}`;
};

/** What a tool answered: its last text block, as the card reads it. */
function lastText(result: ToolResult): string {
  const texts = result.content.flatMap((block) =>
    block.type === "text" && block.text ? [block.text] : [],
  );
  return texts.at(-1) ?? "";
}

/** A tool's JSON answer, read through the schema it must meet. */
function read<T>(schema: z.ZodType<T>, text: string): T {
  return schema.parse(JSON.parse(text));
}

async function account(name: string): Promise<Person> {
  const email = `${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`;
  const password = "Onboard123!";
  const res = await fetch(`${AUTH}/accounts:signUp?key=demo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      displayName: name,
      returnSecureToken: true,
    }),
  });
  expect(res.ok, "the auth emulator signs a new person up").toBe(true);
  const made = SignUpSchema.parse(await res.json());
  return { name, email, password, idToken: made.idToken };
}

async function signIn(page: Page, who: Person): Promise<void> {
  await page.goto(`${BASE}/signin`, { waitUntil: "domcontentloaded" });
  const passwordBox = page.getByLabel("Password", { exact: true });
  // The switch works once the form has hydrated; try until it does.
  await expect(async () => {
    await page.getByText("Use a password").click();
    await expect(passwordBox).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 90_000 });
  await page.getByLabel("Email").fill(who.email);
  await passwordBox.fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"), {
    timeout: 90_000,
  });
}

/** The person's agent: a key they minted, connected to the MCP route. */
async function agentFor(who: Person): Promise<Client> {
  let token: string | undefined;
  // The account's profile is written as sign-in lands; mint once it exists.
  await expect(async () => {
    const res = await fetch(`${BASE}/api/agent-keys`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${who.idToken}`,
      },
      body: JSON.stringify({
        label: "Claude",
        scopes: ["read", "record", "sources", "team"],
      }),
    });
    expect(res.status).toBe(201);
    const made = KeySchema.parse(await res.json());
    token = made.token ?? made.key?.token ?? made.secret;
    expect(token).toBeTruthy();
  }).toPass({ timeout: 60_000 });
  const client = new Client({ name: "team-onboarding-e2e", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${BASE}/api/agent/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    }),
  );
  return client;
}

async function call(
  client: Client,
  name: string,
  args: Args = {},
): Promise<{ result: ToolResult; text: string }> {
  const result = ToolResultSchema.parse(
    await client.callTool({ name, arguments: args }, undefined, {
      timeout: 120_000,
    }),
  );
  return { result, text: lastText(result) };
}

/** A small MCP Apps host: the card's tools/call goes to the real client. */
function host(first: ToolResult): string {
  return `<script>
(() => {
  const deliver = (data) => setTimeout(() => window.dispatchEvent(new MessageEvent("message", { data, source: window })), 0);
  window.postMessage = (m) => {
    if (m.method === "ui/initialize") deliver({ jsonrpc: "2.0", id: m.id, result: { protocolVersion: m.params.protocolVersion, hostInfo: { name: "e2e", version: "1" }, hostCapabilities: { serverTools: {}, openLinks: {} }, hostContext: { theme: "light" } } });
    if (m.method === "ui/notifications/initialized") deliver({ jsonrpc: "2.0", method: "ui/notifications/tool-result", params: ${JSON.stringify(first)} });
    if (m.method === "tools/call") window.__call(m.params.name, m.params.arguments || {}).then((r) => deliver({ jsonrpc: "2.0", id: m.id, result: r }));
    if (m.method === "ui/open-link") { window.__open(m.params.url); deliver({ jsonrpc: "2.0", id: m.id, result: {} }); }
  };
})();
</script>`;
}

async function openCard(
  context: BrowserContext,
  client: Client,
  args: Args,
): Promise<{ card: Page; opened: string[] }> {
  const { result: first } = await call(client, "buffalo.onboard", args);
  const card = await context.newPage();
  const opened: string[] = [];
  await card.exposeFunction("__call", (name: string, a: Args) =>
    client.callTool({ name, arguments: a }, undefined, { timeout: 120_000 }),
  );
  await card.exposeFunction("__open", (url: string) => {
    opened.push(url);
  });
  await card.setContent(
    projectsCardHtml.replace("<head>", `<head>${host(first)}`),
  );
  return { card, opened };
}

/** Candidate repos: real, small and public, since starting reads GitHub. */
const candidates = [
  {
    clientId: "clsx",
    name: "clsx",
    line: "Class names",
    repo: "lukeed/clsx",
    pushedAt: new Date(Date.now() - 2 * DAY).toISOString(),
  },
  {
    clientId: "dset",
    name: "dset",
    line: "Deep set",
    repo: "lukeed/dset",
    pushedAt: new Date(Date.now() - 0.2 * DAY).toISOString(),
  },
  {
    clientId: "uvu",
    name: "uvu",
    repo: "lukeed/uvu",
    pushedAt: new Date(Date.now() - 40 * DAY).toISOString(),
  },
];
const picked = ["clsx", "dset"];
const TEAM = "Lake crew";

async function teamNames(client: Client): Promise<string[]> {
  const { text } = await call(client, "buffalo.team");
  return read(TeamsSchema, text).teams.map((team) => team.name);
}

async function projectNames(client: Client): Promise<string[]> {
  const { text } = await call(client, "buffalo.project");
  return read(ProjectsSchema, text).projects.map((row) => row.project.name);
}

test.describe(
  "Agent onboarding — projects in, then a team, each at a person's yes",
  { tag: "@emulator" },
  () => {
    test.describe.configure({ mode: "serial", timeout: 180_000 });

    let maya: Person;
    let sam: Person;
    let mayaContext: BrowserContext;
    let samContext: BrowserContext;
    let mayaPage: Page;
    let samPage: Page;
    let mayaAgent: Client;
    let samAgent: Client;
    let card: Page;
    let opened: string[];
    let approval = "";
    let joinLink = "";
    let joinPage = "";
    const startedIds: string[] = [];

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(240_000);
      // Without NEXT_PUBLIC_SITE_URL set to this server, the MCP route calls
      // the production site with a local key. Its sign-in answer names the
      // origin it uses.
      const refusal = await fetch(`${BASE}/api/agent/mcp`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      });
      expect(
        await refusal.text(),
        `start the server with NEXT_PUBLIC_SITE_URL=${BASE}`,
      ).toContain(`${BASE}/api/agent/mcp`);

      maya = await account("Maya");
      mayaContext = await browser.newContext({ baseURL: BASE });
      await mayaContext.grantPermissions(
        ["clipboard-read", "clipboard-write"],
        {
          origin: BASE,
        },
      );
      mayaPage = await mayaContext.newPage();
      await signIn(mayaPage, maya);
      mayaAgent = await agentFor(maya);
    });

    test.afterAll(async () => {
      await mayaAgent?.close().catch(() => {});
      await samAgent?.close().catch(() => {});
      await mayaContext?.close().catch(() => {});
      await samContext?.close().catch(() => {});
      // The repos are freed for the next run: only their owner deletes.
      for (const id of startedIds) {
        await fetch(`${BASE}/api/projects/${id}`, {
          method: "DELETE",
          headers: { authorization: `Bearer ${maya.idToken}` },
        }).catch(() => {});
      }
    });

    test("1. onboard reads every candidate and writes nothing", async () => {
      const { result, text } = await call(mayaAgent, "buffalo.onboard", {
        candidates,
      });
      expect(result.isError ?? false, text).toBe(false);
      const plan = read(OnboardSchema, text);
      expect(plan.candidates.map((c) => c.clientId).sort()).toEqual(
        candidates.map((c) => c.clientId).sort(),
      );
      for (const candidate of plan.candidates)
        expect(candidate.status).toBe("new");
      expect(plan.steps.length).toBeGreaterThan(0);
      expect(plan.projects).toHaveLength(0);
      expect(await projectNames(mayaAgent)).toHaveLength(0);
      expect(await teamNames(mayaAgent)).toHaveLength(0);
    });

    test("2. the card starts only the two she ticks", async () => {
      ({ card, opened } = await openCard(mayaContext, mayaAgent, {
        candidates,
      }));
      const boxes = card.locator(".picks input[type=checkbox]");
      await expect(boxes).toHaveCount(3, { timeout: 60_000 });
      for (let i = 0; i < 3; i++) await expect(boxes.nth(i)).not.toBeChecked();
      await expect(
        card.getByRole("button", { name: "Start", exact: true }),
      ).toBeVisible();

      for (const name of picked)
        await card.getByRole("checkbox", { name: `Bring in ${name}` }).check();
      await card.getByRole("button", { name: "Start 2" }).click();
      for (const name of picked)
        await expect(
          card.locator(`li[data-client-id="${name}"]`),
        ).toContainText("Started", { timeout: 120_000 });
      await expect(boxes).toHaveCount(1);
      await expect(card.locator('li[data-client-id="uvu"]')).not.toContainText(
        "Started",
      );

      const { text } = await call(mayaAgent, "buffalo.onboard", { candidates });
      const reread = read(OnboardSchema, text);
      const status = Object.fromEntries(
        reread.candidates.map((c) => [c.clientId, c.status]),
      );
      expect(status).toEqual({ clsx: "yours", dset: "yours", uvu: "new" });
      for (const c of reread.candidates)
        if (c.projectId) startedIds.push(c.projectId);
      expect(startedIds).toHaveLength(2);
      expect((await projectNames(mayaAgent)).sort()).toEqual(picked);
    });

    test("3. starting a team from the card asks, and makes nothing yet", async () => {
      const start = card
        .locator("form.choice")
        .filter({ hasText: "Start a team" });
      await start.getByLabel("Team name").fill(TEAM);
      for (const name of picked)
        await start.getByRole("checkbox", { name }).check();
      await start.getByRole("button", { name: "Start it" }).click();
      const approve = card.getByRole("link", {
        name: "Approve on Buffalo Projects",
      });
      await expect(approve).toBeVisible({ timeout: 60_000 });
      await expect(card.getByRole("status")).toHaveText(
        `Asked to start ${TEAM}.`,
      );
      approval = local((await approve.getAttribute("href")) ?? "");
      expect(approval).toMatch(/\/h\/[^/?#]+/u);
      expect(await teamNames(mayaAgent)).toHaveLength(0);
    });

    test("4. her yes on the approval page starts the team with both", async () => {
      await mayaPage.goto(approval, { waitUntil: "domcontentloaded" });
      const approve = mayaPage.getByRole("button", { name: "Approve" });
      await expect(approve).toBeVisible({ timeout: 90_000 });
      await approve.click();
      await expect(mayaPage.getByText(/^Approved\./u)).toBeVisible({
        timeout: 60_000,
      });
      await expect
        .poll(() => teamNames(mayaAgent), { timeout: 60_000 })
        .toEqual([TEAM]);
      const { text } = await call(mayaAgent, "buffalo.team");
      const team = read(TeamsSchema, text).teams[0]!;
      const { text: table } = await call(mayaAgent, "buffalo.team", {
        teamId: team.id,
      });
      for (const id of startedIds) expect(table).toContain(id);
    });

    test("5. the join link she makes on Projects goes through sign-in", async () => {
      await mayaPage.goto(`${BASE}/projects`, {
        waitUntil: "domcontentloaded",
      });
      const make = mayaPage.getByRole("button", { name: "Make a join link" });
      await expect(make).toBeVisible({ timeout: 90_000 });
      await make.click();
      const copy = mayaPage.getByRole("button", { name: "Copy join link" });
      await expect(copy).toBeVisible({ timeout: 30_000 });
      await copy.click();
      joinLink = await mayaPage.evaluate(() => navigator.clipboard.readText());
      expect(joinLink.startsWith(`${BASE}/signin?redirect=`)).toBe(true);
      const back = new URL(joinLink).searchParams.get("redirect") ?? "";
      expect(back).toMatch(/^\/projects\?join=[^&]+$/u);
      await expect(mayaPage.getByText(joinLink, { exact: true })).toBeVisible();
    });

    test("6. Sam's agent turns the link into his yes, and he isn't on yet", async ({
      browser,
    }) => {
      test.setTimeout(240_000);
      sam = await account("Sam");
      samContext = await browser.newContext({ baseURL: BASE });
      samPage = await samContext.newPage();
      await signIn(samPage, sam);
      samAgent = await agentFor(sam);

      const { result, text } = await call(samAgent, "buffalo.team_ask", {
        kind: "join",
        link: joinLink,
      });
      expect(result.isError ?? false, text).toBe(false);
      const { join } = read(JoinSchema, text);
      expect(join.name).toBe(TEAM);
      expect(join.link).toMatch(/\/projects\?join=/u);
      joinPage = local(join.link);
      expect(await teamNames(samAgent)).toHaveLength(0);
      expect(await projectNames(samAgent)).toHaveLength(0);
    });

    test("7. Sam says yes and reaches both projects", async () => {
      await samPage.goto(joinPage, { waitUntil: "domcontentloaded" });
      const ask = samPage.locator("section").filter({
        has: samPage.getByRole("heading", { name: `Join ${TEAM}` }),
      });
      await expect(ask).toBeVisible({ timeout: 90_000 });
      await ask.getByRole("button", { name: "Join", exact: true }).click();
      await expect
        .poll(() => teamNames(samAgent), { timeout: 60_000 })
        .toEqual([TEAM]);
      await expect
        .poll(async () => (await projectNames(samAgent)).sort(), {
          timeout: 60_000,
        })
        .toEqual(picked);
    });

    test("8. Sam's Projects page lists both projects", async () => {
      await samPage.goto(`${BASE}/projects`, { waitUntil: "domcontentloaded" });
      // Projects he works on through the team, not only ones he owns, are his
      // rows. Landed with the contributor-projects change to Projects.
      const table = samPage.getByRole("table", {
        name: /^Your projects over twelve weeks/u,
      });
      await expect(table).toBeVisible({ timeout: 90_000 });
      // Quiet projects fold under one row; whether these are quiet is GitHub's.
      const fold = table.locator('button[aria-expanded="false"]');
      if ((await fold.count()) > 0) await fold.first().click();
      for (const name of picked) await expect(table).toContainText(name);
    });

    test("9. a garbage join link and a declined start change nothing", async () => {
      const garbage = `${BASE}/signin?redirect=${encodeURIComponent("/projects?join=not-a-real-token-000")}`;
      const { result, text } = await call(samAgent, "buffalo.team_ask", {
        kind: "join",
        link: garbage,
      });
      expect(result.isError, text).toBe(true);
      expect(text).toContain("That link was turned off or ran out");
      expect(text).not.toContain('"join"');
      expect(await teamNames(samAgent)).toEqual([TEAM]);

      // A team starts with at least one project in no team: the third one.
      const third = candidates[2]!;
      const { text: begun } = await call(mayaAgent, "buffalo.start", {
        projects: [
          {
            clientId: third.clientId,
            name: third.name,
            line: "Test runner",
            repo: third.repo,
          },
        ],
      });
      const uvuId = read(StartSchema, begun).results[0]!.projectId;
      startedIds.push(uvuId);

      const { result: asked, text: ask } = await call(
        mayaAgent,
        "buffalo.team_ask",
        { kind: "start", name: "Second crew", projectIds: [uvuId] },
      );
      expect(asked.isError ?? false, ask).toBe(false);
      // The start ask carries its approval link.
      const link = read(AskedSchema, ask).asked[0]!.link;
      expect(await teamNames(mayaAgent)).toEqual([TEAM]);
      await mayaPage.goto(local(link), {
        waitUntil: "domcontentloaded",
      });
      const decline = mayaPage.getByRole("button", { name: "Decline" });
      await expect(decline).toBeVisible({ timeout: 90_000 });
      await decline.click();
      await expect(mayaPage.getByText(/^Declined\./u)).toBeVisible({
        timeout: 60_000,
      });
      expect(await teamNames(mayaAgent)).toEqual([TEAM]);
      const { text: after } = await call(mayaAgent, "buffalo.onboard", {
        candidates,
      });
      const uvu = read(OnboardSchema, after).projects.find(
        (p) => p.id === uvuId,
      );
      expect(uvu, "uvu is still hers").toBeDefined();
      expect(
        uvu?.team ?? null,
        "the declined start put uvu in no team",
      ).toBeNull();
    });
  },
);
