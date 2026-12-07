import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  readFanout,
  readOutcomes,
  readSharedOutcomes,
  startFanout,
} from "@/projectRecord/outcomeStore";
import {
  actOnLoop,
  createProject,
  mintAgentKey,
  personGrant,
  readInbox,
  recordEvents,
  updateProject,
  verifyAgentKey,
} from "@/projectRecord/store";

/** One call across many projects read back as one table, and what moved after each ship. */

let db: Firestore;
const ana = personGrant("o-ana");
const ben = personGrant("o-ben");
const now = new Date(Date.UTC(2026, 11, 7, 12, 0));
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 86_400_000).toISOString();
const OPEN = { PROJECT_RECORD_SHARED_OUTCOMES: "true" };

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-outcomes"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function project(name: string, owner = ana) {
  return createProject(db, owner, { name, line: "", status: "active" }, now);
}

async function agentOf(holder: string, label: string) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record", "loops"], projectIds: null },
    now,
  );
  const grant = await verifyAgentKey(db, token, now);
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

/** Users 4 a week before a deploy, `after` a few days after it. */
async function shipped(
  projectId: string,
  after: number,
  tag: string,
  holder = "o-ana",
) {
  const koda = await agentOf(holder, `koda-${tag}`);
  await recordEvents(
    db,
    koda,
    projectId,
    [
      {
        clientId: `u1-${tag}`,
        kind: "measure",
        title: "Paying customers",
        at: daysAgo(12),
        data: { name: "Paying customers", value: 4, unit: "" },
      },
      {
        clientId: `d-${tag}`,
        kind: "deploy",
        title: "New onboarding",
        at: daysAgo(10),
      },
      {
        clientId: `u2-${tag}`,
        kind: "measure",
        title: "Paying customers",
        at: daysAgo(5),
        data: { name: "Paying customers", value: after, unit: "" },
      },
    ],
    now,
  );
}

describe("fan-out", () => {
  it("asks every project one question and reads the answers back as one table, failures first", async () => {
    const one = await project("Fan One");
    const two = await project("Fan Two");
    const koda = await agentOf("o-ana", "koda");
    await expect(
      startFanout(
        db,
        ana,
        { question: "Is checkout working?", target: { projectIds: [one.id] } },
        now,
      ),
    ).rejects.toMatchObject({ code: "invalid" });
    const run = await startFanout(
      db,
      koda,
      {
        question: "Is checkout working?",
        target: { projectIds: [one.id, two.id] },
        clientId: "checkout",
      },
      at(1),
    );
    expect(run).toMatchObject({
      skill: "answer",
      ask: "Is checkout working?",
      runner: { holderId: "o-ana", label: "koda" },
    });
    // The question reaches the runner as the task itself.
    const inbox = await readInbox(db, koda, at(2));
    expect(
      inbox.filter((i) => i.run?.id === run.id).map((i) => i.title),
    ).toEqual(["Is checkout working?", "Is checkout working?"]);

    const item = run.items[one.id];
    const loopId = item && "loopId" in item ? item.loopId : "";
    await actOnLoop(
      db,
      koda,
      one.id,
      loopId,
      { action: "claim", minutes: 30 },
      at(3),
    );
    const [answer] = await recordEvents(
      db,
      koda,
      one.id,
      [
        {
          clientId: "a1",
          kind: "check",
          title: "Paid in test mode",
          data: { name: "answer", result: "pass" },
        },
      ],
      at(4),
    );
    await actOnLoop(
      db,
      koda,
      one.id,
      loopId,
      { action: "close", outcome: "done", evidence: [answer!.id] },
      at(5),
    );
    await recordEvents(
      db,
      koda,
      two.id,
      [
        {
          clientId: "a2",
          kind: "check",
          title: "500 on submit",
          data: { name: "answer", result: "fail" },
        },
      ],
      at(6),
    );
    const { rows } = await readFanout(db, ana, run.id, at(7));
    expect(
      rows.map((r) => [r.projectName, r.status, r.result, r.line]),
    ).toEqual([
      ["Fan Two", "waiting", "fail", "500 on submit"],
      ["Fan One", "done", "pass", "Paid in test mode"],
    ]);
    // Someone not on the run never reads it.
    await expect(readFanout(db, ben, run.id, at(7))).rejects.toMatchObject({
      code: "not-found",
    });
  });
});

describe("what moved", () => {
  it("reads each measure a week before and after a ship, ranks it, and writes nothing new on a second read", async () => {
    const moved = await project("Moved");
    await shipped(moved.id, 9, "m");
    const [outcome] = await readOutcomes(
      db,
      ana,
      { projectId: moved.id, limit: 20 },
      now,
    );
    expect(outcome).toMatchObject({
      projectId: moved.id,
      settled: true,
      shared: false,
      ship: { kind: "deploy", title: "New onboarding", by: "koda-m" },
      measures: [
        {
          name: "Paying customers",
          before: { value: 4 },
          after: { value: 9 },
          delta: 5,
        },
      ],
    });
    expect(
      await readOutcomes(
        db,
        ana,
        { projectId: moved.id, measure: "customers", limit: 20 },
        now,
      ),
    ).toHaveLength(1);
    expect(
      await readOutcomes(
        db,
        ana,
        { projectId: moved.id, measure: "visits", limit: 20 },
        now,
      ),
    ).toHaveLength(0);
    const later = new Date(now.getTime() + 2 * 3_600_000);
    const [again] = await readOutcomes(
      db,
      ana,
      { projectId: moved.id, limit: 20 },
      later,
    );
    // Settled: recomputed, found the same, left alone.
    expect(again?.computedAt).toBe(outcome?.computedAt);
    await expect(
      readOutcomes(db, ben, { projectId: moved.id, limit: 20 }, now),
    ).rejects.toMatchObject({ code: "not-found" });
  });
});

describe("the shared pool", () => {
  it("stays closed until the gate opens, answers only someone who shares, and never carries a name", async () => {
    expect(await readSharedOutcomes(db, ana, {})).toEqual({
      open: false,
      sharing: false,
      lines: [],
    });
    const projects = await Promise.all(
      ["Pool A", "Pool B", "Pool C"].map((name) => project(name)),
    );
    expect(await readSharedOutcomes(db, ana, OPEN)).toMatchObject({
      open: true,
      sharing: false,
      lines: [],
    });
    // Sharing is a person's call, never an agent's.
    const koda = await agentOf("o-ana", "koda-pool");
    await expect(
      updateProject(
        db,
        { ...koda, scopes: ["read", "record", "loops", "manage"] },
        projects[0]!.id,
        { expectedRevision: projects[0]!.revision, shareOutcomes: true },
        now,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    const share = async (
      owner: typeof ana,
      each: Awaited<ReturnType<typeof project>>,
      after: number,
      tag: string,
    ) => {
      await shipped(each.id, after, tag, owner.principalId);
      return updateProject(
        db,
        owner,
        each.id,
        { expectedRevision: each.revision, shareOutcomes: true },
        now,
      );
    };
    for (const [index, each] of projects.entries()) {
      await share(ana, each, 6 + index * 2, `pool${index}`);
    }
    await readOutcomes(db, ana, { limit: 100 }, now);
    const deployUsers = (
      lines: readonly { category: string; shipKind: string }[],
    ) => lines.filter((l) => l.category === "users" && l.shipKind === "deploy");
    // Ana shares, but her own three ships are never what she reads back.
    const alone = await readSharedOutcomes(db, ana, OPEN);
    expect(alone).toMatchObject({ open: true, sharing: true });
    expect(deployUsers(alone.lines)).toEqual([]);
    // Three ships from three other projects, owned by someone else.
    const others = await Promise.all(
      ["Pool D", "Pool E", "Pool F"].map((name) => project(name, ben)),
    );
    const sharing = [];
    for (const [index, each] of others.entries()) {
      sharing.push(await share(ben, each, 7 + index * 2, `pool-ben${index}`));
    }
    await readOutcomes(db, ben, { limit: 100 }, now);
    const pool = await readSharedOutcomes(db, ana, OPEN);
    // Only Ben's three: Ana's own three would make it six.
    expect(deployUsers(pool.lines)).toEqual([
      expect.objectContaining({ ships: 3, rose: 3 }),
    ]);
    // Ben reads the mirror image: Ana's three, never his own.
    expect(
      deployUsers((await readSharedOutcomes(db, ben, OPEN)).lines),
    ).toEqual([expect.objectContaining({ ships: 3, rose: 3 })]);
    const text = JSON.stringify(pool);
    for (const secret of [
      "Pool A",
      "Pool D",
      "New onboarding",
      "Paying",
      "koda",
      "o-ben",
      projects[0]!.id,
      others[0]!.id,
    ]) {
      expect(text).not.toContain(secret);
    }
    // Two owners stop sharing: the line falls under the minimum and goes.
    for (const each of sharing.slice(0, 2)) {
      await updateProject(
        db,
        ben,
        each.id,
        { expectedRevision: each.revision, shareOutcomes: false },
        now,
      );
    }
    const after = await readSharedOutcomes(db, ana, OPEN);
    expect(deployUsers(after.lines)).toEqual([]);
  });
});
