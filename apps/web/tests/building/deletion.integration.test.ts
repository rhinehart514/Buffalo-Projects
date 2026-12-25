import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it, vi } from "vitest";

import {
  BUILDING_ACCOUNT_LINKS,
  beginAccountDeletion,
  completeAccountDeletion,
  deleteAccountData,
} from "@/account/deletion";
import { adminDb } from "@/services/firebaseAdmin";

vi.hoisted(() => {
  // Deletion goes through the app's own Admin SDK: point it at this suite's
  // emulator before that module reads its configuration.
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "1";
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] = "demo-buffalo-record";
});

const prefix = `staged-delete-${randomUUID()}`;
const deleting = `${prefix}-owner`;
const other = `${prefix}-other`;
const untouched = `${prefix}-untouched`;
const fixturePaths: string[] = [];

async function fixture(
  path: string,
  data: {
    ownerId?: string;
    recipientId?: string;
    uid?: string;
    handle?: string;
    status?: string;
    message?: string;
  },
) {
  fixturePaths.push(path);
  await adminDb.doc(path).set(data);
}

afterAll(async () => {
  for (const path of fixturePaths) {
    await adminDb.doc(path).delete();
  }
  await adminDb.collection("accountDeletionOperations").doc(deleting).delete();
});

describe("build records in the existing account-deletion lifecycle", () => {
  it("removes all owned program records and either side of a private exchange, preserving unrelated work", async () => {
    await fixture(`builders/${deleting}`, {
      uid: deleting,
      handle: deleting,
      status: "active",
    });
    await fixture(`builders/${other}`, {
      uid: other,
      handle: other,
      status: "active",
    });
    for (const link of BUILDING_ACCOUNT_LINKS) {
      await fixture(`${link.collection}/${prefix}-owned`, {
        ownerId: deleting,
        message: "Private fixture",
      });
      await fixture(`${link.collection}/${untouched}`, {
        ownerId: other,
        message: "Other person's work",
      });
    }
    await fixture(`projectExchanges/${prefix}-sent`, {
      ownerId: other,
      responderId: deleting,
      message: "Shared private exchange",
    });
    await fixture(`builders/${deleting}/buildCycleState/current`, {
      ownerId: deleting,
    });
    await beginAccountDeletion(deleting, deleting);
    const result = await deleteAccountData(deleting, deleting, () =>
      Promise.resolve([]),
    );
    expect(result.firestoreDocumentsDeleted).toBeGreaterThanOrEqual(
      BUILDING_ACCOUNT_LINKS.length + 3,
    );
    expect(
      (await adminDb.collection("builders").doc(deleting).get()).exists,
    ).toBe(false);
    for (const link of BUILDING_ACCOUNT_LINKS) {
      expect(
        (await adminDb.collection(link.collection).doc(`${prefix}-owned`).get())
          .exists,
      ).toBe(false);
      expect(
        (await adminDb.collection(link.collection).doc(untouched).get()).exists,
      ).toBe(true);
    }
    expect(
      (await adminDb.collection("projectExchanges").doc(`${prefix}-sent`).get())
        .exists,
    ).toBe(false);
    expect(
      (await adminDb.doc(`builders/${deleting}/buildCycleState/current`).get())
        .exists,
    ).toBe(false);
    await completeAccountDeletion(deleting);
  });
});
