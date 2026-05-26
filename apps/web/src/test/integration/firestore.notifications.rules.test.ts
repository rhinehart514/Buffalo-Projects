import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { readFile } from "node:fs/promises";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

let testEnv: RulesTestEnvironment;

describe("Firestore notification rules", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-buffalo",
      firestore: { rules: await readFile("../../firestore.rules", "utf8") },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  it("only lets actors create notifications and recipients read or mark read", async () => {
    const actorDb = testEnv.authenticatedContext("actor").firestore();
    await assertSucceeds(
      addDoc(collection(actorDb, "notifications"), {
        userId: "target",
        projectId: "p1",
        type: "comment",
        actorId: "actor",
        actorName: "Actor",
        message: "left feedback",
        read: false,
        createdAt: serverTimestamp(),
      }),
    );

    const otherDb = testEnv.authenticatedContext("other").firestore();
    await expect(
      assertFails(
        addDoc(collection(otherDb, "notifications"), {
          userId: "target",
          projectId: "p1",
          type: "comment",
          actorId: "actor",
          actorName: "Actor",
          message: "spoofed feedback",
          read: false,
          createdAt: serverTimestamp(),
        }),
      ),
    ).resolves.toBeDefined();

    const targetDb = testEnv.authenticatedContext("target").firestore();
    const notificationQuery = query(
      collection(targetDb, "notifications"),
      where("userId", "==", "target"),
    );
    await expect(
      assertSucceeds(getDocs(notificationQuery)),
    ).resolves.toBeDefined();

    const docs = await getDocs(notificationQuery);
    const notificationId = docs.docs[0]!.id;
    await assertSucceeds(
      updateDoc(doc(targetDb, "notifications", notificationId), {
        read: true,
        readAt: serverTimestamp(),
      }),
    );

    await expect(
      assertFails(
        updateDoc(doc(targetDb, "notifications", notificationId), {
          actorName: "Changed",
        }),
      ),
    ).resolves.toBeDefined();
  });
});
