import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openExchangeSchema } from "@/exchanges/contracts";
import { pooledAskId } from "@/exchanges/pool";
import { answerPooledAsks, joinPool } from "@/exchanges/poolStore";
import { createExchange } from "@/exchanges/store";
import { sendNotices } from "@/notices/store";
import { readSignals } from "@/projectRecord/signalStore";
import {
  actOnLoop,
  changeProjectMembers,
  child,
  createProject,
  mintAgentKey,
  personGrant,
  RECORD_COLLECTIONS,
  recordEvents,
  systemGrant,
  verifyAgentKey,
} from "@/projectRecord/store";
import type { OutgoingEmail } from "@/services/mailer";

/** News reaches the person it's for, in the same write as the change. */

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
  (await readSignals(db, grant, since, at(30))).signals
    .filter((signal) => signal.projectId === projectId)
    .map((signal) => [signal.kind, signal.title]);

describe("signals", () => {
  it("tell a person work was handed to them, and nobody about their own move", async () => {
    const project = await shared("Signals handed");
    const [opened] = await recordEvents(
      db,
      jo,
      project.id,
      [
        {
          clientId: "t",
          kind: "task",
          title: "Add security headers",
          data: { assignee: { holderId: "sig-nia", label: null } },
        },
      ],
      at(1),
    );
    expect(await news(nia, project.id)).toEqual([
      ["handed", "Add security headers"],
    ]);
    expect(await news(jo, project.id)).toEqual([]);
    // Finishing it tells whoever wrote it.
    await actOnLoop(
      db,
      nia,
      project.id,
      opened!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(3),
    );
    expect(await news(jo, project.id)).toEqual([
      ["came-back", "Done: Add security headers"],
    ]);
  });

  it("tell nobody when work is handed to an agent", async () => {
    const project = await shared("Signals to an agent");
    const koda = await agentOf("sig-nia", "koda");
    await recordEvents(
      db,
      jo,
      project.id,
      [
        {
          clientId: "t",
          kind: "task",
          title: "Rotate the push key",
          data: { assignee: { holderId: "sig-nia", label: "koda" } },
        },
      ],
      at(1),
    );
    expect(await news(koda, project.id)).toEqual([]);
    expect(await news(nia, project.id)).toEqual([]);
  });

  it("put an agent's request in front of every owner", async () => {
    const project = await shared("Signals asks");
    const koda = await agentOf("sig-nia", "asker");
    await recordEvents(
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
  });

  it("drop the news of a project someone has left", async () => {
    const project = await shared("Signals left");
    await recordEvents(
      db,
      jo,
      project.id,
      [
        {
          clientId: "l",
          kind: "task",
          title: "Check the shop",
          data: { assignee: { holderId: "sig-nia", label: null } },
        },
      ],
      at(1),
    );
    expect(await news(nia, project.id)).toHaveLength(1);
    await changeProjectMembers(
      db,
      jo,
      project.id,
      { remove: ["sig-nia"] },
      at(2),
    );
    expect(await news(nia, project.id)).toEqual([]);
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
    const nightly = systemGrant("record-read", "sig-jo");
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
    // When the owner last looked, as stored before the 12/10 cleanup cut the
    // seen route (#357); notices still read it.
    await child(db, project.id, RECORD_COLLECTIONS.cursors, "mail-ada").set({
      seenAt: at(3).toISOString(),
    });
    expect((await run()).find((r) => r.uid === "mail-ada")?.outcome).toBe(
      "nothing",
    );
    expect(sent).toHaveLength(1);
    // What comes after that look is still mailed.
    await recordEvents(
      db,
      koda,
      project.id,
      [
        {
          clientId: "m3",
          kind: "request",
          title: "Pin the launch tweet",
          data: { surface: "public" },
        },
      ],
      at(4),
    );
    await run();
    expect(sent.map((email) => email.subject)).toEqual([
      "Waiting on your yes: Post the launch note (Signals mail)",
      "Waiting on your yes: Pin the launch tweet (Signals mail)",
    ]);
  });

  it("never resends a job question's answer once the record news beside it is told", async () => {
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
    // "Ask about this job", answered by the employer for everyone who asked.
    const asked = await createExchange(
      "mail-bo",
      openExchangeSchema.parse({
        kind: "question",
        subject: "Is the January start date firm?",
        with: {
          kind: "organization",
          name: "Lakeside Bakery",
          organizationSlug: "sig-lakeside-bakery",
        },
        about: { jobId: "sig-baker-1" },
        sent: true,
      }),
      { db, now: new Date() },
    );
    expect(await joinPool("mail-bo", asked, { db })).toBe(true);
    await answerPooledAsks(
      [pooledAskId("sig-lakeside-bakery", "sig-baker-1")],
      "Yes, January 5.",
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
    // One message carries both.
    expect(sent[0]?.text).toContain(
      "Lakeside Bakery answered: Yes, January 5.",
    );
    expect(sent[0]?.text).toContain("Ship the pricing page");
    // The answer is still unseen and the record news is still within a day,
    // but both were told: the next hour has nothing to send or hold.
    expect((await run()).find((r) => r.uid === "mail-bo")?.outcome).toBe(
      "nothing",
    );
    expect(sent).toHaveLength(1);
  });
});
