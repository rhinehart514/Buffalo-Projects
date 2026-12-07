import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { applyRecipe, readRecipeOffers } from "@/projectRecord/recipeStore";
import type { ProbePorts } from "@/projectRecord/siteProbe";
import {
  actOnLoop,
  attachSource,
  changeProjectMembers,
  createProject,
  listRuns,
  mintAgentKey,
  personGrant,
  readBrief,
  readInbox,
  recordEvents,
  updateProject,
  verifyAgentKey,
} from "@/projectRecord/store";
import {
  readWatches,
  runDueWatches,
  unwatch,
  watch,
} from "@/projectRecord/watchStore";

/** Work done once that keeps paying: recipes across projects, watches across nights. */

let db: Firestore;
const jo = personGrant("r-jo");
const day = (n: number, minutes = 0) =>
  new Date(Date.UTC(2026, 11, 7 + n, 3, minutes));

beforeAll(() => {
  // The nightly watch acts only for people the project record is open to.
  process.env["PROJECT_RECORD_BUILDER_IDS"] = "r-jo,r-ana";
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-recipes"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function project(name: string) {
  const made = await createProject(
    db,
    jo,
    { name, line: "", status: "active" },
    day(0),
  );
  return changeProjectMembers(
    db,
    jo,
    made.id,
    { add: { "r-ana": "owner" } },
    day(0),
  );
}

async function agentOf(holder: string, label: string) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record", "loops"], projectIds: null },
    day(0),
  );
  const grant = await verifyAgentKey(db, token, day(0));
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

/** A site whose answers change from night to night. */
function site() {
  let headers = new Headers({
    "strict-transport-security": "max-age=1",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
  });
  const ports: ProbePorts = {
    fetch: async () =>
      new Response("<html><title>Kiln</title></html>", {
        status: 200,
        headers,
      }),
    resolve: async () => ["93.184.216.34"],
    clock: () => 0,
  };
  return {
    ports,
    answerWith: (next: Headers) => {
      headers = next;
    },
  };
}

describe("recipes", () => {
  it("keeps a fix when work closes, offers it where the same problem is open, and applies it once", async () => {
    const fixed = await project("Kiln Shop");
    const open = await project("Glaze Store");
    const koda = await agentOf("r-ana", "koda");
    const [finding] = await recordEvents(
      db,
      koda,
      fixed.id,
      [
        {
          clientId: "f",
          kind: "finding",
          title:
            "Security headers reach images and CSS only; every PHP page on kilnshop.com is sent without them",
          data: { severity: "high" },
        },
      ],
      day(0, 1),
    );
    const [check] = await recordEvents(
      db,
      koda,
      fixed.id,
      [
        {
          clientId: "c",
          kind: "check",
          title: "Security headers: all present after the .htaccess change",
          data: { name: "Security headers", result: "pass", simulated: false },
        },
      ],
      day(0, 2),
    );
    await actOnLoop(
      db,
      koda,
      fixed.id,
      finding!.loopId!,
      { action: "close", outcome: "done", evidence: [check!.id] },
      day(0, 3),
    );
    // Closing it again, or a dropped item, keeps nothing new.
    const [other] = await recordEvents(
      db,
      jo,
      open.id,
      [
        {
          clientId: "o",
          kind: "finding",
          title: "Security headers missing on every PHP page of glazestore.com",
          data: { severity: "high" },
        },
        { clientId: "u", kind: "task", title: "Write the pricing page" },
      ],
      day(0, 4),
    );
    const offers = await readRecipeOffers(db, jo, null);
    const here = offers.filter((offer) => offer.target.projectId === open.id);
    expect(here).toHaveLength(1);
    expect(here[0]).toMatchObject({
      recipe: {
        projectName: "Kiln Shop",
        checkName: "Security headers",
        closedBy: { kind: "agent", label: "koda" },
      },
      target: { loopId: other!.loopId, severity: "high" },
    });
    expect(here[0]!.recipe.fix).toContain("after the .htaccess change");
    // Never offered back to the project it came from.
    expect(offers.some((offer) => offer.target.projectId === fixed.id)).toBe(
      false,
    );

    const applied = await applyRecipe(
      db,
      jo,
      {
        recipeId: here[0]!.recipe.id,
        projectId: open.id,
        loopId: other!.loopId!,
      },
      day(0, 5),
    );
    const again = await applyRecipe(
      db,
      jo,
      {
        recipeId: here[0]!.recipe.id,
        projectId: open.id,
        loopId: other!.loopId!,
      },
      day(0, 6),
    );
    expect(again.taskLoopId).toBe(applied.taskLoopId);
    const inbox = await readInbox(db, koda, day(0, 7));
    expect(inbox.map((item) => item.title)).toContain(
      "Apply fix: Security headers missing on every PHP page of glazestore.com",
    );
    expect(
      (await readRecipeOffers(db, jo, open.id)).map((o) => o.target.loopId),
    ).not.toContain(other!.loopId);
    // Someone who isn't on the project it came from never sees it.
    expect(await readRecipeOffers(db, personGrant("r-stranger"), null)).toEqual(
      [],
    );
  });
});

describe("watches", () => {
  it("probes the site nightly, opens work once when a check comes back, and clears when it passes", async () => {
    const kiln = await project("Kiln Watch");
    await attachSource(
      db,
      jo,
      kiln.id,
      {
        kind: "site",
        ref: "https://kilnwatch.example.com",
        countsPublicly: false,
      },
      day(0),
    );
    const { ports, answerWith } = site();
    const first = await watch(
      db,
      jo,
      kiln.id,
      { site: true },
      day(0, 1),
      ports,
    );
    expect(first.watches.map((w) => [w.name, w.lastResult])).toEqual([
      ["Directory listing", "pass"],
      ["Response time", "pass"],
      ["Security headers", "pass"],
      ["Site answers", "pass"],
    ]);
    // Twice in a night runs nothing more.
    expect(
      await runDueWatches(db, day(0, 30), { projectId: kiln.id, ports }),
    ).toEqual({
      ran: 0,
      skipped: 0,
    });

    // The next night the headers are gone: one task, high, for whoever watched.
    answerWith(new Headers());
    await runDueWatches(db, day(1, 2), { ports });
    const night2 = await readBrief(db, jo, kiln.id, day(1, 3));
    const cameBack = night2.openLoops.filter(
      (l) => l.title === "Came back: Security headers",
    );
    expect(cameBack).toHaveLength(1);
    expect(cameBack[0]).toMatchObject({
      severity: "high",
      assignee: { holderId: "r-jo", label: null },
    });
    // Still failing the night after: no second task.
    await runDueWatches(db, day(2, 2), { ports });
    const night3 = await readBrief(db, jo, kiln.id, day(2, 3));
    expect(
      night3.openLoops.filter((l) => l.title === "Came back: Security headers"),
    ).toHaveLength(1);
    // Fixed: the watch passes and lets the regression go.
    answerWith(
      new Headers({
        "strict-transport-security": "max-age=1",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'self'",
      }),
    );
    await runDueWatches(db, day(3, 2), { ports });
    const fixed = await readWatches(db, jo, kiln.id, day(3, 3), ports);
    expect(
      fixed.watches.find((w) => w.name === "Security headers"),
    ).toMatchObject({
      lastResult: "pass",
      regressionLoopId: null,
    });

    // Paused: nothing is probed.
    const now = await readBrief(db, jo, kiln.id, day(3, 4));
    await updateProject(
      db,
      jo,
      kiln.id,
      { expectedRevision: now.project.revision, status: "paused" },
      day(3, 5),
    );
    answerWith(new Headers());
    const paused = await runDueWatches(db, day(4, 2), { ports });
    expect(paused.ran).toBe(0);
    // The earlier one stays open for its fixer; no new one while it's paused.
    const still = await readBrief(db, jo, kiln.id, day(4, 3));
    expect(
      still.openLoops.filter((l) => l.title === "Came back: Security headers"),
    ).toHaveLength(1);
    expect(
      still.recent.filter(
        (e) => e.kind === "check" && e.recordedAt >= day(4, 0).toISOString(),
      ),
    ).toEqual([]);
  });

  it("reruns an agent's check every night with its own skill, and stops when unwatched", async () => {
    const shop = await project("Kiln SEO");
    const koda = await agentOf("r-ana", "auditor");
    await recordEvents(
      db,
      koda,
      shop.id,
      [
        {
          clientId: "seo",
          kind: "check",
          title: "seo-audit: 92",
          data: { name: "seo-audit", result: "pass", simulated: false },
        },
      ],
      day(0, 1),
    );
    const before = await readWatches(db, jo, shop.id, day(0, 2));
    expect(before.watchable).toEqual([
      {
        name: "seo-audit",
        kind: "skill",
        runner: { holderId: "r-ana", label: "auditor" },
      },
    ]);
    const watching = await watch(
      db,
      jo,
      shop.id,
      { check: "seo-audit" },
      day(0, 3),
    );
    const skill = watching.watches.find((w) => w.name === "seo-audit");
    expect(skill).toMatchObject({
      kind: "skill",
      runner: { label: "auditor" },
    });
    const runs = await listRuns(db, jo, day(0, 4));
    const schedule = runs.find((r) => r.run.id === skill?.scheduleId);
    expect(schedule?.run).toMatchObject({ skill: "seo-audit", every: "day" });
    // The agent's next result fails: the night's read opens work for it.
    await recordEvents(
      db,
      koda,
      shop.id,
      [
        {
          clientId: "seo-2",
          kind: "check",
          title: "seo-audit: 41",
          data: { name: "seo-audit", result: "fail", simulated: false },
        },
      ],
      day(1, 0),
    );
    await runDueWatches(db, day(1, 4), { projectId: shop.id });
    const brief = await readBrief(db, jo, shop.id, day(1, 5));
    expect(
      brief.openLoops.find((l) => l.title === "Came back: seo-audit"),
    ).toMatchObject({ assignee: { holderId: "r-ana", label: "auditor" } });
    const stopped = await unwatch(db, jo, shop.id, "seo-audit", day(1, 6));
    expect(stopped.watches).toEqual([]);
    const after = await listRuns(db, jo, day(1, 7));
    expect(
      after.find((r) => r.run.id === skill?.scheduleId)?.run.every ?? null,
    ).toBeNull();
  });
});
