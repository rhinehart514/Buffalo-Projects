import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { readFile } from "node:fs/promises";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

describe("Firestore launch privacy rules", () => {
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

  it("exposes public builders and keeps private builders private", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "builders/public-builder"), {
        privacy: "public",
        role: "builder",
      });
      await setDoc(doc(ctx.firestore(), "builders/private-builder"), {
        privacy: "private",
        role: "builder",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    await expect(
      assertSucceeds(getDoc(doc(anonDb, "builders/public-builder"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(anonDb, "builders/private-builder"))),
    ).resolves.toBeDefined();

    const ownerDb = testEnv.authenticatedContext("private-builder").firestore();
    await expect(
      assertSucceeds(getDoc(doc(ownerDb, "builders/private-builder"))),
    ).resolves.toBeDefined();
  });

  it("allows public proof project reads but not private work-entry reads", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "builders/public-builder"), {
        privacy: "public",
        role: "builder",
      });
      await setDoc(
        doc(ctx.firestore(), "builders/public-builder/projects/project-1"),
        {
          title: "Proof project",
          collaboratorIds: [],
        },
      );
      await setDoc(
        doc(ctx.firestore(), "builders/public-builder/workEntries/entry-1"),
        {
          title: "Private build note",
        },
      );
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    await expect(
      assertSucceeds(
        getDoc(doc(anonDb, "builders/public-builder/projects/project-1")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getDoc(doc(anonDb, "builders/public-builder/workEntries/entry-1")),
      ),
    ).resolves.toBeDefined();

    const ownerDb = testEnv.authenticatedContext("public-builder").firestore();
    await expect(
      assertSucceeds(
        getDoc(doc(ownerDb, "builders/public-builder/workEntries/entry-1")),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps vouch tokens and OAuth evidence sources server-only", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "vouchTokens/token-1"), {
        builderId: "builder-1",
      });
      await setDoc(
        doc(ctx.firestore(), "builders/builder-1/evidenceSources/github"),
        {
          accessToken: "secret",
        },
      );
    });

    const ownerDb = testEnv.authenticatedContext("builder-1").firestore();
    await expect(
      assertFails(getDoc(doc(ownerDb, "vouchTokens/token-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getDoc(doc(ownerDb, "builders/builder-1/evidenceSources/github")),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps deferred programs out of direct Firestore access", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "programs/program-1"), {
        title: "Paused program",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const userDb = testEnv.authenticatedContext("builder-1").firestore();
    await expect(
      assertFails(getDocs(collection(anonDb, "programs"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(userDb, "programs/program-2"), {
          title: "Should not write",
        }),
      ),
    ).resolves.toBeDefined();
  });

  it("exposes cohort metadata to signed-in builders but not anon, and blocks client writes", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "cohorts/cohort-1"), {
        name: "Buffalo · Fall 2026",
        status: "forming",
        cadence: "weekly",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const userDb = testEnv.authenticatedContext("builder-1").firestore();

    await expect(
      assertSucceeds(getDoc(doc(userDb, "cohorts/cohort-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(anonDb, "cohorts/cohort-1"))),
    ).resolves.toBeDefined();
    // Cohorts are written server-side only (operator console / matcher).
    await expect(
      assertFails(
        setDoc(doc(userDb, "cohorts/cohort-2"), { name: "client write" }),
      ),
    ).resolves.toBeDefined();
  });

  it("lets a builder read only their own membership, never another's, and blocks client writes", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "memberships/m-mine"), {
        builderId: "builder-1",
        cohortId: null,
        status: "applied",
      });
      await setDoc(doc(ctx.firestore(), "memberships/m-theirs"), {
        builderId: "builder-2",
        cohortId: null,
        status: "applied",
      });
    });

    const mineDb = testEnv.authenticatedContext("builder-1").firestore();

    await expect(
      assertSucceeds(getDoc(doc(mineDb, "memberships/m-mine"))),
    ).resolves.toBeDefined();
    // A builder cannot read another's application — it carries their signals.
    await expect(
      assertFails(getDoc(doc(mineDb, "memberships/m-theirs"))),
    ).resolves.toBeDefined();
    // Intake + matching write server-side; clients cannot.
    await expect(
      assertFails(
        setDoc(doc(mineDb, "memberships/m-new"), {
          builderId: "builder-1",
          status: "applied",
        }),
      ),
    ).resolves.toBeDefined();
  });
});
