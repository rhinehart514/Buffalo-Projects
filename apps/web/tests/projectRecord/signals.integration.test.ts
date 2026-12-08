import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { askThroughLink, createAskLink } from "@/exchanges/store";
import { sendNotices } from "@/notices/store";
import { readSignals } from "@/projectRecord/signalStore";
import {
  actOnLoop,
  changeBrief,
  changeProjectMembers,
  createProject,
  markSeen,
  mintAgentKey,
  personGrant,
  recordEvents,
  systemGrant,
  verifyAgentKey,
} from "@/projectRecord/store";
import type { OutgoingEmail } from "@/services/mailer";

/** News reaches the person or agent it's for, in the same write as the change. */

let db: Firestore;
const jo = personGrant("sig-jo");
const nia = personGrant("sig-nia");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 7, 12, minutes));
const START = "0.000000000";

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-signals"),
  );
  // As production sets it (services/firebaseAdmin.ts): exchanges leave optional fields undefined.
  db.settings({ ignoreUndefinedProperties: true });
});
afterAll(async () => {
  await db.terminate();
});

async function shared(name: string) {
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
    { add: { "sig-nia": "owner" } },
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

const news = async (
  grant: Parameters<typeof readSignals>[1],
  projectId: string,
  since = START,
) =>
  (await readSignals(db, grant, { since, waitSeconds: 0 }, at(30))).signals
    .filter((signal) => signal.projectId === projectId)
    .map((signal) => [signal.kind, signal.title]);

describe("signals", () => {
  it("tell an agent work was handed to it, and nobody about their own move", async () => {
    const project = await shared("Signals handed");
    const koda = await agentOf("sig-nia", "koda");
    const [opened] = await recordEvents(
      db,
      jo,
      project.id,
      [
        {
          clientId: "t",
          kind: "task",
          title: "Add security headers",
          data: { assignee: { holderId: "sig-nia", label: "koda" } },
        },
      ],
      at(1),
    );
    expect(await news(koda, project.id)).toEqual([
      ["handed", "Add security headers"],
    ]);
    expect(await news(jo, project.id)).toEqual([]);
    expect(await news(nia, project.id)).toEqual([]);
    // Handing it on tells the next hand; finishing it tells whoever wrote it.
    const grid = await agentOf("sig-jo", "grid");
    await actOnLoop(
      db,
      koda,
      project.id,
      opened!.loopId!,
      { action: "assign", to: { holderId: "sig-jo", label: "grid" } },
      at(2),
    );
    expect(await news(grid, project.id)).toEqual([
      ["handed", "Add security headers"],
    ]);
    await actOnLoop(
      db,
      grid,
      project.id,
      opened!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(3),
    );
    expect(await news(jo, project.id)).toEqual([
      ["came-back", "Done: Add security headers"],
    ]);
  });

  it("put an agent's request in front of every owner and its answer in front of the agent", async () => {
    const project = await shared("Signals asks");
    const koda = await agentOf("sig-nia", "asker");
    const [asked] = await recordEvents(
      db,
      koda,
      project.id,
      [
        {
          clientId: "r",
          kind: "request",
          title: "Email the pilot family",
          data: { surface: "outreach" },
        },
      ],
      at(1),
    );
    expect(await news(jo, project.id)).toEqual([
      ["request-opened", "Email the pilot family"],
    ]);
    expect(await news(nia, project.id)).toEqual([
      ["request-opened", "Email the pilot family"],
    ]);
    const before = await readSignals(
      db,
      koda,
      { since: START, waitSeconds: 0 },
      at(30),
    );
    await actOnLoop(
      db,
      nia,
      project.id,
      asked!.loopId!,
      { action: "close", outcome: "dropped", evidence: [] },
      at(2),
    );
    expect(await news(koda, project.id, before.cursor)).toEqual([
      ["request-answered", "Declined: Email the pilot family"],
    ]);
    // From the new cursor there's nothing more.
    const after = await readSignals(
      db,
      koda,
      { since: before.cursor, waitSeconds: 0 },
      at(30),
    );
    expect(
      (
        await readSignals(
          db,
          koda,
          { since: after.cursor, waitSeconds: 0 },
          at(30),
        )
      ).signals,
    ).toEqual([]);
  });

  it("tell every member's agents the brief changed, but not when an agent only proposes", async () => {
    const project = await shared("Signals brief");
    const koda = await agentOf("sig-nia", "reader");
    await changeBrief(
      db,
      koda,
      project.id,
      {
        op: "propose",
        section: "who",
        text: "Carers",
        reason: "Three interviews",
      },
      at(1),
    );
    expect(await news(koda, project.id)).toEqual([]);
    await changeBrief(
      db,
      jo,
      project.id,
      { op: "boundary", surface: "money", setting: "ask" },
      at(2),
    );
    expect(await news(koda, project.id)).toEqual([
      ["brief-changed", "Boundary: money ask"],
    ]);
  });

  it("hold a read open until news arrives", async () => {
    const project = await shared("Signals wait");
    const koda = await agentOf("sig-nia", "waiter");
    const start = await readSignals(
      db,
      koda,
      { since: START, waitSeconds: 0 },
      at(30),
    );
    const started = Date.now();
    const waiting = readSignals(
      db,
      koda,
      { since: start.cursor, waitSeconds: 10 },
      at(30),
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    await recordEvents(
      db,
      jo,
      project.id,
      [
        {
          clientId: "w",
          kind: "task",
          title: "Rotate the push key",
          data: { assignee: { holderId: "sig-nia", label: "waiter" } },
        },
      ],
      at(4),
    );
    const heard = await waiting;
    expect(heard.signals.map((s) => [s.kind, s.title])).toEqual([
      ["handed", "Rotate the push key"],
    ]);
    expect(Date.now() - started).toBeLessThan(8_000);
    // With nothing new it gives up when the wait runs out, keeping its place.
    const quiet = await readSignals(
      db,
      koda,
      { since: heard.cursor, waitSeconds: 1 },
      at(30),
    );
    expect(quiet).toEqual({ signals: [], cursor: heard.cursor });
  });

  it("drop the news of a project someone has left", async () => {
    const project = await shared("Signals left");
    const koda = await agentOf("sig-nia", "leaver");
    await recordEvents(
      db,
      jo,
      project.id,
      [
        {
          clientId: "l",
          kind: "task",
          title: "Check the shop",
          data: { assignee: { holderId: "sig-nia", label: "leaver" } },
        },
      ],
      at(1),
    );
    expect(await news(koda, project.id)).toHaveLength(1);
    await changeProjectMembers(
      db,
      jo,
      project.id,
      { remove: ["sig-nia"] },
      at(2),
    );
    expect(await news(koda, project.id)).toEqual([]);
  });

  it("put an agent's decision in front of the owners, who alone can close it", async () => {
    const project = await shared("Signals decision");
    const koda = await agentOf("sig-nia", "decider");
    await recordEvents(
      db,
      koda,
      project.id,
      [{ clientId: "d", kind: "decision", title: "Drop the waitlist page" }],
      at(1),
    );
    expect(await news(jo, project.id)).toEqual([
      ["question", "Drop the waitlist page"],
    ]);
    expect(await news(nia, project.id)).toEqual([
      ["question", "Drop the waitlist page"],
    ]);
  });

  it("hand serious work the record raised itself to the owners when nobody holds it", async () => {
    const project = await shared("Signals nightly");
    const nightly = systemGrant("watch", "sig-jo");
    await recordEvents(
      db,
      nightly,
      project.id,
      [
        {
          clientId: "cb",
          kind: "task",
          title: "Came back: Homepage loads",
          data: { severity: "high" },
        },
        {
          clientId: "low",
          kind: "task",
          title: "Tidy the footer",
          data: { severity: "low" },
        },
      ],
      at(1),
    );
    expect(await news(jo, project.id)).toEqual([
      ["handed", "Came back: Homepage loads"],
    ]);
    expect(await news(nia, project.id)).toEqual([
      ["handed", "Came back: Homepage loads"],
    ]);
  });

  it("email an owner what is waiting on them, once, and not what they already looked at", async () => {
    const project = await createProject(
      db,
      personGrant("mail-ada"),
      { name: "Signals mail", line: "", status: "active" },
      at(0),
    );
    const koda = await agentOf("mail-ada", "mailer");
    const sent: OutgoingEmail[] = [];
    const run = () =>
      sendNotices({
        db,
        mailer: {
          send: (email) => {
            sent.push(email);
            return Promise.resolve();
          },
        },
        tableUrl: "https://buffaloprojects.com/app",
        now: new Date(),
        addressFor: (uid) =>
          Promise.resolve(uid === "mail-ada" ? "ada@example.test" : null),
      });
    await recordEvents(
      db,
      koda,
      project.id,
      [
        {
          clientId: "m",
          kind: "request",
          title: "Post the launch note",
          data: { surface: "public" },
        },
      ],
      at(1),
    );
    await run();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe("ada@example.test");
    expect(sent[0]?.subject).toBe(
      "Waiting on your yes: Post the launch note (Signals mail)",
    );
    expect(sent[0]?.text).toContain(
      `https://buffaloprojects.com/app/p/${project.id}`,
    );
    // The same news is never sent twice.
    await run();
    expect(sent).toHaveLength(1);
    // News the owner already saw on the project page isn't mailed.
    await recordEvents(
      db,
      koda,
      project.id,
      [
        {
          clientId: "m2",
          kind: "request",
          title: "Tweet the launch",
          data: { surface: "public" },
        },
      ],
      at(2),
    );
    await markSeen(db, personGrant("mail-ada"), project.id, at(3));
    await run();
    expect(sent).toHaveLength(1);
  });

  it("never resends an open question once the record news beside it is told", async () => {
    const project = await createProject(
      db,
      personGrant("mail-bo"),
      { name: "Signals mixed", line: "", status: "active" },
      at(0),
    );
    const koda = await agentOf("mail-bo", "mixer");
    const sent: OutgoingEmail[] = [];
    const run = () =>
      sendNotices({
        db,
        mailer: {
          send: (email) => {
            sent.push(email);
            return Promise.resolve();
          },
        },
        tableUrl: "https://buffaloprojects.com/app",
        now: new Date(),
        addressFor: (uid) =>
          Promise.resolve(uid === "mail-bo" ? "bo@example.test" : null),
      });
    await askThroughLink(
      await createAskLink("mail-bo", db),
      { from: "Priya", question: "Free in January?" },
      { db, now: new Date() },
    );
    await recordEvents(
      db,
      koda,
      project.id,
      [
        {
          clientId: "x",
          kind: "request",
          title: "Ship the pricing page",
          data: { surface: "public" },
        },
      ],
      at(1),
    );
    await run();
    expect(sent).toHaveLength(1);
    // The question is still open and the record news is still within a day,
    // but both were told: the next hour sends nothing.
    await run();
    expect(sent).toHaveLength(1);
  });
});
