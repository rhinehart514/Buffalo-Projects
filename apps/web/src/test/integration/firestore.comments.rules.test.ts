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
  getDoc,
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
        coOwnerIds: ["co-owner"],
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

  it("hides private-project comments from anonymous and unrelated readers", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/private"), {
        ownerId: "owner",
        isPublic: false,
        coOwnerIds: ["co-owner"],
      });
      await setDoc(doc(ctx.firestore(), "comments/private-comment"), {
        projectId: "private",
        userId: "author",
        userDisplayName: "Author",
        content: "Private feedback",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isEdited: false,
        mentions: [],
      });
    });

    await expect(
      assertFails(
        getDoc(
          doc(
            testEnv.unauthenticatedContext().firestore(),
            "comments",
            "private-comment",
          ),
        ),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getDoc(
          doc(
            testEnv.authenticatedContext("unrelated").firestore(),
            "comments",
            "private-comment",
          ),
        ),
      ),
    ).resolves.toBeDefined();
    await assertSucceeds(
      getDoc(
        doc(
          testEnv.authenticatedContext("owner").firestore(),
          "comments",
          "private-comment",
        ),
      ),
    );
    await assertSucceeds(
      getDoc(
        doc(
          testEnv.authenticatedContext("co-owner").firestore(),
          "comments",
          "private-comment",
        ),
      ),
    );
    await assertSucceeds(
      getDoc(
        doc(
          testEnv.authenticatedContext("author").firestore(),
          "comments",
          "private-comment",
        ),
      ),
    );
  });

  it("revokes public comment reads when the project becomes private", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/transitions"), {
        ownerId: "owner",
        isPublic: true,
        coOwnerIds: ["co-owner"],
      });
    });

    const authorDb = testEnv
      .authenticatedContext("author", { name: "Author" })
      .firestore();
    const commentRef = await addDoc(collection(authorDb, "comments"), {
      projectId: "transitions",
      userId: "author",
      userDisplayName: "Author",
      content: "Visible while public",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      isEdited: false,
      mentions: [],
    });

    const anonymousDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anonymousDb, "comments", commentRef.id)));

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), "workspaces/transitions"), {
        isPublic: false,
      });
    });

    await expect(
      assertFails(getDoc(doc(anonymousDb, "comments", commentRef.id))),
    ).resolves.toBeDefined();
    await assertSucceeds(
      getDoc(
        doc(
          testEnv.authenticatedContext("owner").firestore(),
          "comments",
          commentRef.id,
        ),
      ),
    );
    await assertSucceeds(
      getDoc(
        doc(
          testEnv.authenticatedContext("co-owner").firestore(),
          "comments",
          commentRef.id,
        ),
      ),
    );
    await assertSucceeds(getDoc(doc(authorDb, "comments", commentRef.id)));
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
