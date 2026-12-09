import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readAdoption } from "@/projectRecord/adoptionStore";
import {
  recordShareLinkOpen,
  turnOffShareLink,
  turnOnShareLink,
} from "@/projectRecord/shareLinks";
import { createProject, personGrant } from "@/projectRecord/store";

/** Opens of a workspace share link (/s/[token]) reach the adoption count. */

let db: Firestore;
const owner = personGrant("s-owner");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 9, 12, minutes));
const noAdmins = { getUsers: async () => ({ users: [], notFound: [] }) };

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-share-opens"),
  );
});
afterAll(async () => {
  await db.terminate();
});

describe("share link opens", () => {
  it("counts one open per visit and none on a link that is off", async () => {
    const project = await createProject(
      db,
      owner,
      { name: "Opens", line: "", status: "active" },
      at(0),
    );
    const link = await turnOnShareLink(db, owner, project.id, at(0));

    // The project's own people opening their link are not someone else.
    expect(await recordShareLinkOpen(db, link, at(1), "s-owner")).toBe(false);
    expect(await recordShareLinkOpen(db, link, at(1), "s-reader")).toBe(true);
    // Same visit: a reload moments later is not a second reader.
    expect(await recordShareLinkOpen(db, link, at(5))).toBe(false);
    expect(await recordShareLinkOpen(db, link, at(45))).toBe(true);
    expect(await recordShareLinkOpen(db, "not-a-token", at(50))).toBe(false);

    const report = await readAdoption({
      db,
      auth: noAdmins,
      adminEmails: undefined,
      now: at(60),
    });
    const week = report.weeks.at(-1)!;
    expect(week.sharedOpens).toBeGreaterThanOrEqual(2);
    expect(week.sharesOpened).toBeGreaterThanOrEqual(1);

    await turnOffShareLink(db, owner, project.id);
    expect(await recordShareLinkOpen(db, link, at(120))).toBe(false);
  });
});
