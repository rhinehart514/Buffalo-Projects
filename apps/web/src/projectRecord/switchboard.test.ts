import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import {
  deliveredLineSchema,
  EVENT_KIND_RULES,
  agentEventKindSchema,
  handoffCreateSchema,
  recordEventSchema,
  type EventInput,
  type HandoffCreate,
  type RecordEvent,
  type RecordSource,
} from "@buffalo/schema";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken } from "./core";
import { closersFor, evidenceMatches, pageCheckName } from "./doneWhen";
import {
  countWaiting,
  createHandoff,
  forgetDeliveredOf,
  listProjectHandoffs,
  moveByLink,
  readByLink,
  readDelivered,
  readHandoff,
  readWaiting,
  updateHandoff,
} from "./handoffStore";
import { keptReadings } from "./readingsCache";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  recordEvents,
  sourceAdapterGrant,
  verifyAgentKey,
} from "./store";
import { warmRecordLines } from "./warmStart";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// The switchboard (12/17): done-when evidence closes a handoff, a closed one
// leaves a line on both records, people and agents show what they closed,
// a warm start for whoever picks it up, and asks handed outside a project
// by handle or private link.

const T0 = new Date("2026-12-17T15:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const ana = personGrant("ana");
const bo = personGrant("bo");

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

function ask(
  to: HandoffCreate["to"],
  extra: Partial<HandoffCreate> = {},
): HandoffCreate {
  return handoffCreateSchema.parse({
    clientId: "h1",
    ask: "Fix the login bug",
    to,
    ...extra,
  });
}

async function setup() {
  const { db } = createFirestoreFixture();
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(db, ana, project.id, { add: { bo: "owner" } }, T0);
  const repo = await attachSource(
    db,
    ana,
    project.id,
    { kind: "repo", ref: "kiln/app", countsPublicly: false },
    T0,
  );
  const site = await attachSource(
    db,
    ana,
    project.id,
    { kind: "site", ref: "https://kiln.example", countsPublicly: false },
    T0,
  );
  return { db, projectId: project.id, repo, site };
}

async function agentOf(db: Firestore, holder: string) {
  const { key, token } = await mintAgentKey(
    db,
    holder,
    { label: "koda", scopes: ["read", "record"], projectIds: null },
    T0,
  );
  return { grant: (await verifyAgentKey(db, token, T0))!, keyId: key.id };
}

function commit(sha: string, title: string, minutes: number): EventInput {
  return {
    clientId: `commit:${sha}`,
    kind: "commit",
    title,
    at: at(minutes).toISOString(),
  };
}

async function sourceWrites(
  db: Firestore,
  projectId: string,
  source: RecordSource,
  inputs: EventInput[],
  now: Date,
) {
  const grant = sourceAdapterGrant(
    "ana",
    projectId,
    source.id,
    source.kind === "site" ? "site" : "github",
  );
  return recordEvents(
    db,
    grant,
    projectId,
    inputs.map((input) => ({ ...input, sourceId: source.id })),
    now,
  );
}

async function eventsOf(db: Firestore, projectId: string) {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .doc(projectId)
    .collection(RECORD_COLLECTIONS.events)
    .get();
  return snap.docs.map((d) => recordEventSchema.parse(d.data()));
}

describe("done when", () => {
  it("closes itself when the repository's own reader writes a matching commit, and leaves a line on both records", async () => {
    const { db, projectId, repo } = await setup();
    const koda = await agentOf(db, "bo");
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "agent", keyId: koda.keyId },
        { doneWhen: { kind: "commit", sourceId: repo.id, match: "login" } },
      ),
      at(1),
    );
    expect(made.closesWhen).toBe(
      'a commit read from kiln/app whose title contains "login"',
    );
    // Not matching: stays open.
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("a1", "Tidy readme", 2)],
      at(3),
    );
    expect((await readHandoff(db, ana, made.id, at(3))).state).toBe(
      "submitted",
    );
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("a2", "Fix LOGIN redirect", 4)],
      at(5),
    );
    const closed = await readHandoff(db, ana, made.id, at(5));
    expect(closed.state).toBe("completed");
    expect(closed.closedBy).toBe("evidence");
    expect(closed.evidence?.title).toBe("Fix LOGIN redirect");
    expect(closed.history.at(-1)?.by).toMatchObject({
      kind: "source",
      sourceId: repo.id,
    });
    expect(closed.next).toContain("closed by evidence: Fix LOGIN redirect");

    const done = (await eventsOf(db, projectId)).filter(
      (e) => e.kind === "done",
    );
    expect(done).toHaveLength(1);
    expect(done[0]).toMatchObject({
      title: "Done: Fix the login bug",
      actor: { kind: "source", sourceId: repo.id },
      sourceId: repo.id,
      holderId: "bo",
      data: { handoffId: made.id, closedBy: "evidence", outside: false },
    });
    expect(done[0]!.body).toContain("closed by evidence Fix LOGIN redirect");
    const lines = await readDelivered(db, "bo");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      agent: { keyId: koda.keyId, label: "koda" },
      projectName: "Kiln",
      ask: "Fix the login bug",
      closedBy: "evidence",
      evidence: { title: "Fix LOGIN redirect" },
    });
    // The doer reads it on their own account, through their agent too.
    expect(
      (await readWaiting(db, koda.grant, { now: at(6) })).delivered,
    ).toHaveLength(1);

    // The same read again changes nothing and adds no second line.
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("a2", "Fix LOGIN redirect", 4)],
      at(7),
    );
    expect(
      (await eventsOf(db, projectId)).filter((e) => e.kind === "done"),
    ).toHaveLength(1);
  });

  it("never closes on typed evidence or on evidence older than the ask", async () => {
    const { db, projectId, repo } = await setup();
    const koda = await agentOf(db, "bo");
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "person", id: "bo" },
        { doneWhen: { kind: "commit", sourceId: repo.id } },
      ),
      at(10),
    );
    // An agent types a commit naming the repository: not evidence.
    await recordEvents(
      db,
      koda.grant,
      projectId,
      [{ ...commit("t1", "Fix login", 11), sourceId: repo.id }],
      at(12),
    );
    // The reader writes a commit made before the ask: too old.
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("old", "Fix login", 5)],
      at(13),
    );
    const read = await readHandoff(db, ana, made.id, at(14));
    expect(read.state).toBe("submitted");
    expect(read.closedBy).toBeNull();
  });

  it("asks a person to confirm when it needs a person, instead of closing", async () => {
    const { db, projectId, site } = await setup();
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "person", id: "bo" },
        { needsPerson: true, doneWhen: { kind: "check", sourceId: site.id } },
      ),
      at(1),
    );
    await sourceWrites(
      db,
      projectId,
      site,
      [
        {
          clientId: "site:pass:2026-12-17",
          kind: "check",
          title: "Site answers: 200 in 80 ms",
          data: { name: "Site answers", result: "pass", simulated: false },
        },
      ],
      at(2),
    );
    const read = await readHandoff(db, ana, made.id, at(2));
    expect(read.state).toBe("input-required");
    expect(read.consent).toMatchObject({ status: "pending" });
    expect(read.consent?.ask).toContain("Site answers: 200");
    expect(read.evidence?.title).toBe("Site answers: 200 in 80 ms");
    expect(read.canApprove).toBe(true);
    expect(
      (await eventsOf(db, projectId)).filter((e) => e.kind === "done"),
    ).toHaveLength(0);
  });

  it("refuses a done-when the project's sources can't show, and proposes the ones they can", async () => {
    const { db, projectId, repo, site } = await setup();
    await rejected(
      createHandoff(
        db,
        ana,
        projectId,
        ask(
          { kind: "person", id: "bo" },
          { doneWhen: { kind: "check", sourceId: repo.id } },
        ),
        at(1),
      ),
      "invalid",
    );
    await rejected(
      createHandoff(
        db,
        ana,
        projectId,
        ask(
          { kind: "person", id: "bo" },
          {
            doneWhen: {
              kind: "page",
              sourceId: site.id,
              url: "https://other.example/x",
            },
          },
        ),
        at(1),
      ),
      "invalid",
    );
    const { closers } = await listProjectHandoffs(db, ana, projectId, {
      openOnly: true,
    });
    expect(closers.map((c) => c.doneWhen.kind).sort()).toEqual(
      ["check", "commit", "page", "ship"].sort(),
    );
    for (const closer of closers) {
      // Each is ready to pass back as doneWhen.
      await createHandoff(
        db,
        ana,
        projectId,
        ask(
          { kind: "person", id: "bo" },
          {
            clientId: `c-${closer.doneWhen.kind}`,
            doneWhen: closer.doneWhen,
          },
        ),
        at(2),
      );
    }
  });

  it("matches a page only by the site's own page check at that address", () => {
    const url = "https://kiln.example/pricing";
    const event = {
      kind: "check",
      sourceId: "s1",
      url,
      title: "Page answers: 200",
      data: { name: pageCheckName(url), result: "pass", simulated: false },
    } as RecordEvent;
    expect(evidenceMatches({ kind: "page", sourceId: "s1", url }, event)).toBe(
      true,
    );
    expect(
      evidenceMatches({ kind: "page", sourceId: "s1", url: `${url}/x` }, event),
    ).toBe(false);
    expect(
      evidenceMatches(
        { kind: "measure", sourceId: "s1", name: "Users", atLeast: 10 },
        {
          kind: "measure",
          sourceId: "s1",
          data: { name: "users", value: 12, unit: "" },
        } as RecordEvent,
      ),
    ).toBe(true);
    expect(closersFor([], [])).toEqual([]);
  });

  it("closed by word reads as a person's or an agent's, and done lines are never typed", async () => {
    const { db, projectId } = await setup();
    const koda = await agentOf(db, "bo");
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "agent", keyId: koda.keyId }),
      at(1),
    );
    const { mark } = await keptReadings(db, projectId, "own");
    const done = await updateHandoff(
      db,
      koda.grant,
      projectId,
      made.id,
      { state: "completed", artifacts: [{ url: "https://kiln.example/pr/1" }] },
      at(2),
    );
    // Its done line is evidence, so readings kept before it go.
    expect((await keptReadings(db, projectId, "own")).mark).not.toBe(mark);
    expect(done.closedBy).toBe("agent");
    const line = (await eventsOf(db, projectId)).find((e) => e.kind === "done");
    expect(line?.body).toContain("marked done by agent koda");
    expect(line?.url).toBe("https://kiln.example/pr/1");

    expect(EVENT_KIND_RULES.done.writers).toEqual([]);
    expect(agentEventKindSchema.safeParse("done").success).toBe(false);
    await rejected(
      recordEvents(
        db,
        ana,
        projectId,
        [{ clientId: "x", kind: "done", title: "Done: anything" }],
        at(3),
      ),
      "forbidden",
    );
  });
});

describe("who can take it", () => {
  it("shows each person's and agent's closed history and an agent's scopes, never a score", async () => {
    const { db, projectId, repo } = await setup();
    const koda = await agentOf(db, "bo");
    await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "agent", keyId: koda.keyId },
        { doneWhen: { kind: "commit", sourceId: repo.id } },
      ),
      at(1),
    );
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("c1", "Login fix", 2)],
      at(3),
    );
    const { canHandTo } = await listProjectHandoffs(db, ana, projectId, {
      openOnly: true,
    });
    const agent = canHandTo.find((t) => t.to.kind === "agent");
    expect(agent).toMatchObject({
      holderId: "bo",
      scopes: ["read", "record"],
      closed: {
        total: 1,
        byEvidence: { commit: 1 },
        byWord: 0,
        last: [{ ask: "Fix the login bug", closedBy: "evidence" }],
      },
    });
    expect(JSON.stringify(canHandTo)).not.toMatch(/score|rank/u);
  });
});

describe("warm start", () => {
  const source = (id: string, kind: RecordSource["kind"], label: string) =>
    ({ id, kind, label, url: null, countsPublicly: false }) as RecordSource;
  const event = (
    partial: Partial<RecordEvent> & Pick<RecordEvent, "kind" | "title" | "at">,
  ): RecordEvent =>
    ({
      id: `${partial.kind}${partial.at}${partial.title}`,
      sourceId: "r1",
      url: null,
      data: null,
      actor: {
        kind: "source",
        sourceId: partial.sourceId ?? "r1",
        adapter: "github",
      },
      ...partial,
    }) as RecordEvent;

  it("keeps only what sources wrote, folds checks and commits, and keeps each failure", () => {
    const now = new Date("2026-12-17T12:00:00.000Z");
    const sources = [
      source("r1", "repo", "kiln/app"),
      source("s1", "site", "kiln.example"),
    ];
    const check = (day: number, result: "pass" | "fail", simulated = false) =>
      event({
        kind: "check",
        sourceId: "s1",
        actor: { kind: "source", sourceId: "s1", adapter: "site" },
        title: result === "pass" ? "Site answers: 200" : "Site answers: 503",
        at: `2026-12-${String(day).padStart(2, "0")}T06:00:00.000Z`,
        data: { name: "Site answers", result, simulated },
      });
    const lines = warmRecordLines({
      sources,
      now,
      capped: false,
      events: [
        event({
          kind: "commit",
          title: "base",
          at: "2026-12-16T10:00:00.000Z",
          actor: { kind: "agent", keyId: "k", holderId: "bo", label: "koda" },
        }),
        event({
          kind: "commit",
          title: "Add login",
          at: "2026-12-15T10:00:00.000Z",
        }),
        event({
          kind: "commit",
          title: "Fix login",
          at: "2026-12-16T10:00:00.000Z",
        }),
        check(9, "pass"),
        check(10, "fail"),
        check(11, "pass"),
        check(17, "pass"),
        check(12, "fail", true),
      ],
    });
    const text = lines.join("\n");
    expect(text).toContain(
      'Repo kiln/app: 2 commits 12/15–12/16. Newest: "Fix login" (12/16); "Add login" (12/15).',
    );
    expect(text).toContain(
      "kiln.example Site answers: passed every check 12/9–12/17 except 1 failure below (4 checks)",
    );
    expect(text).toContain(
      "kiln.example Site answers failed 12/10: Site answers: 503.",
    );
    expect(text).toContain(
      "Progress (a commit, deploy, release or sale a source read) on 2 days of the last 28.",
    );
    expect(text).not.toContain("base");
    expect(text).toContain(
      "Not shown: 1 event a person or agent typed; 1 simulated check. None of it is evidence.",
    );
  });

  it("rides on one handoff's read with its open handoffs and moves", async () => {
    const { db, projectId, repo } = await setup();
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("w1", "Ship pricing", 1)],
      at(2),
    );
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }),
      at(3),
    );
    const read = await readHandoff(db, bo, made.id, at(4));
    expect(read.context?.record.join("\n")).toContain(
      "Repo kiln/app: 1 commit",
    );
    expect(read.context?.openHandoffs.map((h) => h.id)).toEqual([made.id]);
    expect(read.context?.moves).toHaveLength(1);
  });
});

describe("outside the project", () => {
  async function withHandle(db: Firestore, handle: string, uid: string) {
    await db.collection("handleIndex").doc(handle).set({ uid });
  }

  it("answers the same for a handle with an account and one without, and never names the account", async () => {
    const { db, projectId } = await setup();
    await withHandle(db, "sam-k", "sam");
    const real = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "@Sam-K" }, { clientId: "a" }),
      at(1),
    );
    const none = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "nobody-here" }, { clientId: "b" }),
      at(1),
    );
    const shape = (h: typeof real) =>
      JSON.stringify({
        ...h,
        id: "",
        link: "",
        outsideLink: "",
        to: { ...h.to, name: "", handle: "" },
        next: h.next.replace(/@[\w-]+|https?:\S+/gu, ""),
      });
    expect(shape(real)).toBe(shape(none));
    expect(real.outsideLink).toMatch(/\/o\/[\w-]{32}$/u);
    expect(JSON.stringify(real)).not.toContain('sam"');
    expect(JSON.stringify(real)).not.toContain("linkHash");
    expect(JSON.stringify(real)).not.toContain("personId");
    const listed = await listProjectHandoffs(db, ana, projectId, {
      openOnly: true,
    });
    expect(Object.keys(listed.people)).not.toContain("sam");
  });

  it("lets a handle's account see it in Needs you and through its agent, move it without the project, and keep the line", async () => {
    const { db, projectId } = await setup();
    await withHandle(db, "sam-k", "sam");
    const sam = personGrant("sam");
    const samAgent = await agentOf(db, "sam");
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "sam-k" }),
      at(1),
    );
    const waiting = await readWaiting(db, sam, { now: at(2) });
    expect(waiting.waiting.map((h) => h.id)).toEqual([made.id]);
    const seen = waiting.waiting[0]!;
    expect(seen.outside).toBe(true);
    expect(seen.projectName).not.toContain("Kiln");
    expect(JSON.stringify(seen)).not.toContain('ana"');
    expect(seen.from).toMatchObject({ kind: "outside" });
    expect(waiting.people).toEqual({});
    expect((await readWaiting(db, samAgent.grant, { now: at(2) })).total).toBe(
      1,
    );
    expect(await countWaiting(db, sam, at(2))).toBe(1);

    const one = await readHandoff(db, sam, made.id, at(2));
    expect(one.context).toBeNull();
    expect(one.people).toEqual({});

    await rejected(
      updateHandoff(db, sam, projectId, made.id, { state: "completed" }, at(3)),
      "invalid",
    );
    const done = await updateHandoff(
      db,
      samAgent.grant,
      projectId,
      made.id,
      { state: "completed", artifacts: [{ url: "https://sam.example/fix" }] },
      at(3),
    );
    expect(done.state).toBe("completed");
    expect(done.history.at(-1)?.by).toEqual({ kind: "system", job: "outside" });
    const line = (await eventsOf(db, projectId)).find((e) => e.kind === "done");
    expect(line?.body).toContain("Done by @sam-k (outside the team)");
    const lines = await readDelivered(db, "sam");
    expect(lines).toHaveLength(1);
    expect(deliveredLineSchema.parse(lines[0])).toMatchObject({
      projectName: null,
      outside: true,
      closedBy: "person",
    });
    // Deleting the account takes its delivered lines.
    expect(await forgetDeliveredOf(db, "sam")).toBe(1);
    expect(await readDelivered(db, "sam")).toEqual([]);
  });

  it("opens by private link with no account: only the ask, then on it, a question, and done with a link", async () => {
    const { db, projectId, repo } = await setup();
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "link", name: "Riley" },
        {
          detail: "The redirect loops",
          doneWhen: { kind: "commit", sourceId: repo.id },
        },
      ),
      at(1),
    );
    const token = made.outsideLink!.split("/o/")[1]!;
    expect(await readByLink(db, "x".repeat(32))).toBeNull();
    const read = await readByLink(db, token);
    expect(read).toMatchObject({
      ask: "Fix the login bug",
      detail: "The redirect loops",
      name: "Riley",
      closesWhen: "a commit",
      yours: true,
    });
    expect(JSON.stringify(read)).not.toMatch(/Kiln|kiln\/app|projectId/u);

    await moveByLink(db, token, { state: "working" }, at(2));
    await rejected(
      moveByLink(db, token, { state: "completed" }, at(3)),
      "invalid",
    );
    const asked = await moveByLink(
      db,
      token,
      { state: "input-required", message: "Which browser?" },
      at(3),
    );
    expect(asked.yours).toBe(false);
    // The question waits on who asked.
    const anaWaits = await readWaiting(db, ana, { now: at(4) });
    expect(anaWaits.waiting.map((h) => h.id)).toEqual([made.id]);
    await updateHandoff(
      db,
      ana,
      projectId,
      made.id,
      { state: "working", message: "Safari" },
      at(4),
    );
    const done = await moveByLink(
      db,
      token,
      {
        state: "completed",
        artifacts: [{ url: "https://riley.example/pr/9" }],
      },
      at(5),
    );
    expect(done.state).toBe("completed");
    expect(done.history.map((m) => m.by)).toEqual([
      "asker",
      "you",
      "you",
      "asker",
      "you",
    ]);
    const line = (await eventsOf(db, projectId)).find((e) => e.kind === "done");
    expect(line?.body).toMatch(/^Done by Riley \(outside the team\)/u);
  });

  it("closes a link handoff by evidence too", async () => {
    const { db, projectId, repo } = await setup();
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "link", name: "Riley" },
        { doneWhen: { kind: "commit", sourceId: repo.id } },
      ),
      at(1),
    );
    await sourceWrites(db, projectId, repo, [commit("e1", "Fix it", 2)], at(3));
    const read = await readByLink(db, made.outsideLink!.split("/o/")[1]!);
    expect(read).toMatchObject({
      state: "completed",
      closedBy: "evidence",
      yours: false,
    });
  });

  it("limits how many asks one person hands outside a day", async () => {
    const { db, projectId } = await setup();
    for (let i = 0; i < 20; i += 1) {
      await createHandoff(
        db,
        ana,
        projectId,
        ask({ kind: "link", name: `P${i}` }, { clientId: `o${i}` }),
        at(i),
      );
    }
    await rejected(
      createHandoff(
        db,
        ana,
        projectId,
        ask({ kind: "link", name: "One more" }, { clientId: "o20" }),
        at(30),
      ),
      "conflict",
    );
  });
});

describe("outside the project: what leaks and who may finish", () => {
  async function withHandle(db: Firestore, handle: string, uid: string) {
    await db.collection("handleIndex").doc(handle).set({ uid });
  }
  const doneLines = async (db: Firestore, projectId: string) =>
    (await eventsOf(db, projectId)).filter((e) => e.kind === "done");
  const fix = {
    state: "completed" as const,
    artifacts: [{ url: "https://sam.example/fix" }],
  };

  it("an outside doer's Done line names no account, and the asker accepting leaves nothing on theirs", async () => {
    const { db, projectId } = await setup();
    await withHandle(db, "sam-k", "sam");
    const real = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "sam-k" }, { clientId: "a" }),
      at(1),
    );
    const none = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "nobody-here" }, { clientId: "b" }),
      at(1),
    );
    // The asker asking a question waits the same whichever handle it was.
    for (const made of [real, none]) {
      await updateHandoff(
        db,
        ana,
        projectId,
        made.id,
        { state: "input-required", message: "Still on?" },
        at(2),
      );
    }
    const waits = await readWaiting(db, ana, { now: at(3) });
    expect(waits.waiting.filter((h) => h.id === real.id).length).toBe(
      waits.waiting.filter((h) => h.id === none.id).length,
    );
    // The asker closes both at once: the Done lines read the same, name no account.
    for (const made of [real, none]) {
      await updateHandoff(
        db,
        ana,
        projectId,
        made.id,
        { state: "completed" },
        at(4),
      );
    }
    const lines = await doneLines(db, projectId);
    expect(lines).toHaveLength(2);
    expect(lines.map((e) => e.holderId)).toEqual([null, null]);
    expect(JSON.stringify(lines)).not.toContain('"sam"');
    expect(await readDelivered(db, "sam")).toEqual([]);
  });

  it("writes a delivered line only when the outside account finished it itself, without the project or the evidence", async () => {
    const { db, projectId, repo } = await setup();
    await withHandle(db, "sam-k", "sam");
    const sam = personGrant("sam");
    const own = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "sam-k" }, { clientId: "own" }),
      at(1),
    );
    const byLink = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "handle", handle: "sam-k" }, { clientId: "link" }),
      at(1),
    );
    const byEvidence = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "handle", handle: "sam-k" },
        { clientId: "ev", doneWhen: { kind: "commit", sourceId: repo.id } },
      ),
      at(1),
    );
    await updateHandoff(db, sam, "outside", own.id, fix, at(2));
    // Who asked holds the link too: finishing there says nothing about the account.
    await moveByLink(db, byLink.outsideLink!.split("/o/")[1]!, fix, at(2));
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("s1", "Private title", 3)],
      at(4),
    );
    expect((await readHandoff(db, ana, byEvidence.id, at(4))).state).toBe(
      "completed",
    );
    const lines = await readDelivered(db, "sam");
    expect(lines.map((l) => l.handoffId)).toEqual([own.id]);
    expect(lines[0]).toMatchObject({ projectId: null, evidence: null });
    expect((await doneLines(db, projectId)).map((e) => e.holderId)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("shows someone outside only the ask, its words and moves: no project, source, match or evidence title", async () => {
    const { db, projectId, repo } = await setup();
    await withHandle(db, "sam-k", "sam");
    const sam = personGrant("sam");
    const made = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "handle", handle: "sam-k" },
        {
          detail: "The redirect loops",
          doneWhen: { kind: "commit", sourceId: repo.id, match: "zebra" },
        },
      ),
      at(1),
    );
    await sourceWrites(
      db,
      projectId,
      repo,
      [commit("z1", "zebra: rotate the private key", 2)],
      at(3),
    );
    const insider = await readHandoff(db, ana, made.id, at(3));
    expect(insider.evidence?.title).toBe("zebra: rotate the private key");
    expect(JSON.stringify(insider.history)).not.toContain("private key");
    const seen = [
      await readHandoff(db, sam, made.id, at(3)),
      ...(await readWaiting(db, sam, { since: T0.toISOString(), now: at(4) }))
        .changed!,
      await readByLink(db, made.outsideLink!.split("/o/")[1]!),
    ];
    for (const view of seen) {
      const text = JSON.stringify(view);
      for (const secret of [
        projectId,
        repo.id,
        "zebra",
        "private key",
        "kiln",
      ]) {
        expect(text).not.toContain(secret);
      }
    }
    expect(seen[0]).toMatchObject({
      ask: "Fix the login bug",
      detail: "The redirect loops",
      state: "completed",
      closesWhen: "a commit",
    });
  });

  it("an agent can't finish what needs a person, and nobody outside finishes past a pending approval", async () => {
    const { db, projectId, repo } = await setup();
    await withHandle(db, "sam-k", "sam");
    const sam = personGrant("sam");
    const samAgent = await agentOf(db, "sam");
    const needs = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "handle", handle: "sam-k" },
        { clientId: "n", needsPerson: true },
      ),
      at(1),
    );
    await rejected(
      updateHandoff(db, samAgent.grant, "outside", needs.id, fix, at(2)),
      "forbidden",
    );
    expect(
      (await updateHandoff(db, sam, "outside", needs.id, fix, at(2))).state,
    ).toBe("completed");

    const pending = await createHandoff(
      db,
      ana,
      projectId,
      ask(
        { kind: "handle", handle: "sam-k" },
        {
          clientId: "p",
          needsPerson: true,
          doneWhen: { kind: "commit", sourceId: repo.id },
        },
      ),
      at(3),
    );
    await sourceWrites(db, projectId, repo, [commit("p1", "Done", 4)], at(5));
    await rejected(
      updateHandoff(db, sam, "outside", pending.id, fix, at(6)),
      "conflict",
    );
    await rejected(
      moveByLink(db, pending.outsideLink!.split("/o/")[1]!, fix, at(6)),
      "conflict",
    );
    await updateHandoff(
      db,
      sam,
      "outside",
      pending.id,
      { state: "input-required", message: "Anything else?" },
      at(6),
    );
    expect(
      (await readHandoff(db, ana, pending.id, at(7))).consent,
    ).toMatchObject({ status: "pending" });
  });

  it("counts asks outside in the same write, so a burst can't pass the day's limit", async () => {
    const { db, projectId } = await setup();
    const tries = await Promise.allSettled(
      Array.from({ length: 25 }, (_, i) =>
        createHandoff(
          db,
          ana,
          projectId,
          ask({ kind: "link", name: `P${i}` }, { clientId: `burst${i}` }),
          at(1),
        ),
      ),
    );
    const made = tries.filter((t) => t.status === "fulfilled").length;
    expect(made).toBeGreaterThan(0);
    expect(made).toBeLessThanOrEqual(20);
  });

  it("gives the same private link back when a create is retried", async () => {
    const { db, projectId } = await setup();
    const first = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "link", name: "Riley" }),
      at(1),
    );
    const again = await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "link", name: "Riley" }),
      at(2),
    );
    expect(again.outsideLink).toBe(first.outsideLink);
    expect(
      await readByLink(db, again.outsideLink!.split("/o/")[1]!),
    ).toMatchObject({ id: first.id });
  });

  it("counts your move only on projects the caller still reaches", async () => {
    const { db, projectId } = await setup();
    const other = await createProject(
      db,
      bo,
      { name: "Elsewhere", line: "", status: "active" },
      T0,
    );
    const { token } = await mintAgentKey(
      db,
      "bo",
      { label: "scoped", scopes: ["read", "record"], projectIds: [other.id] },
      T0,
    );
    const scoped = (await verifyAgentKey(db, token, T0))!;
    await createHandoff(
      db,
      ana,
      projectId,
      ask({ kind: "person", id: "bo" }),
      at(1),
    );
    expect((await readWaiting(db, scoped, { now: at(2) })).total).toBe(0);
    expect(await countWaiting(db, scoped, at(2))).toBe(0);
  });
});
