import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  actOnPipeline,
  listPipelines,
  onPipelineHopClosed,
  readPipeline,
  startPipeline,
} from "@/projectRecord/pipelineStore";
import {
  actOnLoop,
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  readBrief,
  readInbox,
  recordEvents,
  verifyAgentKey,
} from "@/projectRecord/store";

/** One piece of work passed from Nia's agent to Jo's agent to Jo, on its own. */

let db: Firestore;
const jo = personGrant("p-jo");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 7, 14, minutes));

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-pipelines"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function sharedProject(name: string) {
  const project = await createProject(
    db,
    jo,
    { name, line: "", status: "active" },
    at(0),
  );
  return changeProjectMembers(
    db,
    jo,
    project.id,
    { add: { "p-nia": "owner" } },
    at(0),
  );
}

async function agentOf(holder: string, label: string) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record", "loops"], projectIds: null },
    at(0),
  );
  const grant = await verifyAgentKey(db, token, at(0));
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

const hops = [
  {
    to: { holderId: "p-nia", label: "koda" },
    expects: { kind: "result" as const },
  },
  {
    to: { holderId: "p-jo", label: "swarm" },
    expects: { kind: "check" as const, name: "smoke" },
  },
  {
    to: { holderId: "p-jo", label: null },
    expects: { kind: "result" as const },
  },
];

describe("pipelines", () => {
  it("passes work along each hop with the last hop's result, waits when a hop leaves nothing, and finishes", async () => {
    const project = await sharedProject("Chain");
    const koda = await agentOf("p-nia", "koda");
    const swarm = await agentOf("p-jo", "swarm");
    const started = await startPipeline(
      db,
      jo,
      project.id,
      { title: "Ship the pricing page", hops, clientId: "pricing" },
      at(1),
    );
    expect(started).toMatchObject({ state: "running", current: 0 });
    // Starting it again with the same clientId is the same chain.
    const again = await startPipeline(
      db,
      jo,
      project.id,
      { title: "Ship the pricing page", hops, clientId: "pricing" },
      at(1),
    );
    expect(again.id).toBe(started.id);
    const [first] = await readInbox(db, koda, at(2));
    expect(first).toMatchObject({ title: "Ship the pricing page" });

    // koda does hop one and leaves a result.
    const loop0 = started.steps[0]!.loopId!;
    await actOnLoop(
      db,
      koda,
      project.id,
      loop0,
      { action: "claim", minutes: 30 },
      at(2),
    );
    await recordEvents(
      db,
      koda,
      project.id,
      [
        {
          clientId: "copy",
          kind: "note",
          title: "Copy is in",
          body: "Three tiers",
        },
      ],
      at(3),
    );
    const done0 = await actOnLoop(
      db,
      koda,
      project.id,
      loop0,
      { action: "close", outcome: "done", evidence: [] },
      at(4),
    );
    const second = await readPipeline(db, jo, project.id, started.id);
    expect(second).toMatchObject({ state: "running", current: 1 });
    expect(second.steps[0]).toMatchObject({
      outcome: "done",
      result: "Copy is in\nThree tiers",
    });

    // A retry of the same close never hands hop two twice.
    await onPipelineHopClosed(db, {
      grant: koda,
      projectId: project.id,
      loop: done0,
      now: at(5),
    });
    const handed = await readInbox(db, swarm, at(5));
    expect(handed).toHaveLength(1);
    expect(
      (await readPipeline(db, jo, project.id, started.id)).loopIds,
    ).toHaveLength(2);
    // koda can't take what went to swarm.
    const loop1 = second.steps[1]!.loopId!;
    await expect(
      actOnLoop(
        db,
        koda,
        project.id,
        loop1,
        { action: "claim", minutes: 30 },
        at(5),
      ),
    ).rejects.toMatchObject({ code: "taken" });
    const brief = await readBrief(db, jo, project.id, at(5));
    const hopTwo = brief.recent.find(
      (e) => e.loopId === loop1 && e.kind === "task",
    );
    expect(hopTwo?.body).toContain("From koda:\nCopy is in");

    // swarm closes without its smoke check: the chain waits and asks a person.
    await actOnLoop(
      db,
      swarm,
      project.id,
      loop1,
      { action: "close", outcome: "done", evidence: [] },
      at(6),
    );
    const waiting = await readPipeline(db, jo, project.id, started.id);
    expect(waiting).toMatchObject({
      state: "waiting",
      waitingFor: "Step 2 closed without a passing smoke check",
    });
    const asked = await readBrief(db, jo, project.id, at(7));
    expect(
      asked.openLoops.filter((l) => l.needs === "person").map((l) => l.title),
    ).toEqual([
      "Step 2 closed without a passing smoke check: Ship the pricing page. Move it on, or stop it?",
    ]);
    // Only a person moves it on.
    await expect(
      actOnPipeline(
        db,
        koda,
        project.id,
        started.id,
        { action: "advance" },
        at(7),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    const moved = await actOnPipeline(
      db,
      jo,
      project.id,
      started.id,
      { action: "advance" },
      at(8),
    );
    expect(moved).toMatchObject({ state: "running", current: 2 });
    expect(moved.steps[1]?.outcome).toBe("skipped");

    // Jo finishes the last hop by closing it.
    await actOnLoop(
      db,
      jo,
      project.id,
      moved.steps[2]!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(9),
    );
    const finished = await readPipeline(db, jo, project.id, started.id);
    expect(finished.state).toBe("done");
    const after = await readBrief(db, jo, project.id, at(10));
    expect(after.recent.map((e) => e.title)).toContain(
      "Pipeline done: Ship the pricing page",
    );
  });

  it("starts from work already on the project, stops when a hop drops it, and keeps hops on the project", async () => {
    const project = await sharedProject("Chain from an item");
    const koda = await agentOf("p-nia", "koda");
    const [task] = await recordEvents(
      db,
      jo,
      project.id,
      [{ clientId: "headers", kind: "task", title: "Add security headers" }],
      at(1),
    );
    const pipeline = await startPipeline(
      db,
      jo,
      project.id,
      { loopId: task!.loopId!, hops },
      at(2),
    );
    expect(pipeline).toMatchObject({
      title: "Add security headers",
      loopIds: [task!.loopId],
    });
    expect((await readInbox(db, koda, at(3))).map((i) => i.title)).toContain(
      "Add security headers",
    );
    await actOnLoop(
      db,
      koda,
      project.id,
      task!.loopId!,
      { action: "close", outcome: "dropped", evidence: [] },
      at(4),
    );
    expect((await readPipeline(db, jo, project.id, pipeline.id)).state).toBe(
      "stopped",
    );
    await expect(
      startPipeline(
        db,
        jo,
        project.id,
        {
          title: "To a stranger",
          hops: [
            hops[0]!,
            {
              to: { holderId: "stranger", label: null },
              expects: { kind: "result" },
            },
          ],
        },
        at(5),
      ),
    ).rejects.toMatchObject({ code: "invalid" });
    expect(await listPipelines(db, jo, project.id)).toHaveLength(1);
  });
});
