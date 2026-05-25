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
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

let testEnv: RulesTestEnvironment;

describe("Firestore comment rules", () => {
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

  it("allows comments only on public projects by their authenticated author", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/private"), {
        ownerId: "owner",
        isPublic: false,
      });
      await setDoc(doc(ctx.firestore(), "workspaces/public"), {
        ownerId: "owner",
        isPublic: true,
      });
    });

    const userDb = testEnv
      .authenticatedContext("commenter", { name: "Commenter" })
      .firestore();
    const validComment = {
      projectId: "public",
      userId: "commenter",
      userDisplayName: "Commenter",
      content: "Real feedback",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isEdited: false,
      mentions: [],
    };

    await expect(
      assertFails(
        addDoc(collection(userDb, "comments"), {
          ...validComment,
          projectId: "private",
        }),
      ),
    ).resolves.toBeDefined();

    await assertSucceeds(addDoc(collection(userDb, "comments"), validComment));
  });

  it("allows author edits without changing immutable identity fields", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/public"), {
        ownerId: "owner",
        isPublic: true,
      });
    });

    const authorDb = testEnv
      .authenticatedContext("author", { name: "Author" })
      .firestore();
    const commentRef = await addDoc(collection(authorDb, "comments"), {
      projectId: "public",
      userId: "author",
      userDisplayName: "Author",
      content: "First pass",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isEdited: false,
      mentions: [],
    });

    const otherDb = testEnv.authenticatedContext("other").firestore();
    await expect(
      assertFails(
        updateDoc(doc(otherDb, "comments", commentRef.id), {
          content: "Not yours",
          updatedAt: serverTimestamp(),
          isEdited: true,
        }),
      ),
    ).resolves.toBeDefined();

    await assertSucceeds(
      updateDoc(doc(authorDb, "comments", commentRef.id), {
        content: "Edited pass",
        updatedAt: serverTimestamp(),
        isEdited: true,
        mentions: [],
      }),
    );
  });
});
