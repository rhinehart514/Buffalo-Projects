import { initializeApp } from "firebase-admin/app";
import {
  FieldValue,
  getFirestore,
  Timestamp,
  type Firestore,
} from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openExchangeSchema } from "@/exchanges/contracts";
import { pooledAskId } from "@/exchanges/pool";
import { answerPooledAsks, joinPool } from "@/exchanges/poolStore";
import { createExchange } from "@/exchanges/store";
import { sendNotices } from "@/notices/store";
import { readSignals } from "@/projectRecord/signalStore";
import { answerJoin, askToJoin } from "@/projectRecord/joins";
import { turnOnShareLink } from "@/projectRecord/shareLinks";
import {
  changeProjectMembers,
  child,
  createProject,
  personGrant,
  RECORD_COLLECTIONS,
  recordEvents,
} from "@/projectRecord/store";
import type { OutgoingEmail } from "@/services/mailer";

/** News reaches the person it's for, in the same write as the change. */

let db: Firestore;
const jo = personGrant("sig-jo");
const nia = personGrant("sig-nia");
// Counted from an hour ago: news lapses after two weeks and the notices email
// reads the clock.
const BEGAN = Date.now() - 3_600_000;
const at = (minutes: number) => new Date(BEGAN + minutes * 60_000);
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

/** Someone sent the project's link asks to join, and an owner says yes. */
async function joinedBy(projectId: string, uid: string, minute: number) {
  const link = await turnOnShareLink(db, jo, projectId, at(minute));
  await askToJoin(db, uid, link, at(minute));
  await answerJoin(db, jo, projectId, uid, true, at(minute + 1));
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
  it("tell everyone on a project that someone joined, and nobody about their own move", async () => {
    const project = await shared("Signals joined");
    await joinedBy(project.id, "sig-max", 1);
    const told = await news(nia, project.id);
    expect(told.map(([kind]) => kind)).toEqual(["join-asked", "joined"]);
    expect(String(told[1]?.[1])).toContain("is on Signals joined");
    // Jo said yes: Jo hears the ask, never the join Jo made.
    expect((await news(jo, project.id)).map(([kind]) => kind)).toEqual([
      "join-asked",
    ]);
  });

  it("drop the news of a project someone has left", async () => {
    const project = await shared("Signals left");
    await joinedBy(project.id, "sig-lee", 1);
    expect(await news(nia, project.id)).toHaveLength(2);
    await changeProjectMembers(
      db,
      jo,
      project.id,
      { remove: ["sig-nia"] },
      at(3),
    );
    expect(await news(nia, project.id)).toEqual([]);
  });

  it("skip news of a kind retired on 12/12, and still move the reader past it", async () => {
    const project = await shared("Signals retired");
    await db
      .collection(RECORD_COLLECTIONS.signals)
      .doc("sig-retired")
      .set({
        id: "sig-retired",
        recipient: "p:sig-nia",
        kind: "handed",
        projectId: project.id,
        projectName: project.name,
        loopId: "old",
        title: "Add security headers",
        by: { kind: "person", id: "sig-jo" },
        at: at(1).toISOString(),
        seq: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000),
      });
    const read = await readSignals(db, nia, START, at(30));
    expect(read.signals.filter((s) => s.projectId === project.id)).toEqual([]);
    expect(read.cursor).not.toBe(START);
    // Nothing a person or agent records sends news now.
    await recordEvents(
      db,
      jo,
      project.id,
      [{ clientId: "n", kind: "note", title: "Shipped" }],
      at(2),
    );
    expect(await news(nia, project.id)).toEqual([]);
  });

  it("email an owner what is waiting on them, once, and not what they already looked at", async () => {
    const ada = personGrant("mail-ada");
    const project = await createProject(
      db,
      ada,
      { name: "Signals mail", line: "", status: "active" },
      at(0),
    );
    const link = await turnOnShareLink(db, ada, project.id, at(0));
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
    await askToJoin(db, "mail-max", link, at(1));
    await run();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe("ada@example.test");
    expect(sent[0]?.subject).toMatch(
      /^Waiting on your yes: .+ works on Signals mail and asked to join \(Signals mail\)$/u,
    );
    expect(sent[0]?.text).toContain(
      `https://buffaloprojects.com/app/p/${project.id}`,
    );
    expect(sent[0]?.text).not.toContain("handed");
    // The same news is never sent twice.
    await run();
    expect(sent).toHaveLength(1);
    // News the owner already saw on the project page isn't mailed.
    await askToJoin(db, "mail-mo", link, at(2));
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
    await askToJoin(db, "mail-mia", link, at(4));
    await run();
    expect(sent).toHaveLength(2);
  });

  it("never resends a job question's answer once the record news beside it is told", async () => {
    const bo = personGrant("mail-bo");
    const project = await createProject(
      db,
      bo,
      { name: "Signals mixed", line: "", status: "active" },
      at(0),
    );
    const link = await turnOnShareLink(db, bo, project.id, at(0));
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
    await askToJoin(db, "mail-kit", link, at(1));
    await run();
    expect(sent).toHaveLength(1);
    // One message carries both.
    expect(sent[0]?.text).toContain(
      "Lakeside Bakery answered: Yes, January 5.",
    );
    expect(sent[0]?.text).toContain("asked to join");
    // The answer is still unseen and the record news is still within a day,
    // but both were told: the next hour has nothing to send or hold.
    expect((await run()).find((r) => r.uid === "mail-bo")?.outcome).toBe(
      "nothing",
    );
    expect(sent).toHaveLength(1);
  });
});
