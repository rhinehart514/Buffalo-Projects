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
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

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

  it("keeps full builder documents owner/admin-only regardless of public profile", async () => {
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
      assertFails(getDoc(doc(anonDb, "builders/public-builder"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(anonDb, "builders/private-builder"))),
    ).resolves.toBeDefined();

    const ownerDb = testEnv.authenticatedContext("private-builder").firestore();
    await expect(
      assertSucceeds(getDoc(doc(ownerDb, "builders/private-builder"))),
    ).resolves.toBeDefined();
  });

  it("does not let anonymous callers list private workspaces", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/public-workspace"), {
        ownerId: "owner",
        isPublic: true,
        collaborators: [],
      });
      await setDoc(doc(ctx.firestore(), "workspaces/private-workspace"), {
        ownerId: "owner",
        isPublic: false,
        collaborators: [],
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const ownerDb = testEnv.authenticatedContext("owner").firestore();
    const outsiderDb = testEnv.authenticatedContext("outsider").firestore();

    // An unfiltered collection read must fail rather than returning private
    // documents simply because a caller supplied a small limit.
    await expect(
      assertFails(getDocs(query(collection(anonDb, "workspaces"), limit(100)))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getDocs(query(collection(outsiderDb, "workspaces"), limit(100))),
      ),
    ).resolves.toBeDefined();

    // Public gallery queries remain available when their predicate proves that
    // every returned document satisfies the document-level read rule.
    await expect(
      assertSucceeds(
        getDocs(
          query(
            collection(anonDb, "workspaces"),
            where("isPublic", "==", true),
            limit(100),
          ),
        ),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertSucceeds(getDoc(doc(ownerDb, "workspaces/private-workspace"))),
    ).resolves.toBeDefined();
  });

  it("keeps projects, metrics, and work entries out of direct public reads", async () => {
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
      await setDoc(
        doc(ctx.firestore(), "builders/public-builder/metrics/metric-1"),
        { label: "Users", value: 10 },
      );
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    await expect(
      assertFails(
        getDoc(doc(anonDb, "builders/public-builder/projects/project-1")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getDoc(doc(anonDb, "builders/public-builder/metrics/metric-1")),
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

  it("prevents profile owners from granting themselves admin roles", async () => {
    const userDb = testEnv.authenticatedContext("builder-1").firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "builders/builder-1"), {
        privacy: "private",
        role: "builder",
        status: "active",
        apiKeyHash: "server-only",
      });
    });

    await expect(
      assertFails(
        setDoc(doc(userDb, "users/builder-1"), {
          displayName: "Builder",
          role: "admin",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(userDb, "builders/new-builder"), {
          privacy: "private",
          role: "builder",
        }),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertSucceeds(
        setDoc(doc(userDb, "users/builder-1"), {
          displayName: "Builder",
        }),
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertSucceeds(
        setDoc(
          doc(userDb, "builders/builder-1"),
          { privacy: "public" },
          { merge: true },
        ),
      ),
    ).resolves.toBeUndefined();

    await expect(
      assertFails(
        setDoc(
          doc(userDb, "builders/builder-1"),
          { apiKeyHash: "attacker-controlled" },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(
          doc(userDb, "builders/builder-1"),
          { handle: "forged-handle" },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertFails(
        setDoc(
          doc(userDb, "users/builder-1"),
          { displayName: "Builder", role: "admin" },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(
          doc(userDb, "builders/builder-1"),
          { role: "admin" },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps project membership and server-managed fields out of direct writes", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "builders/builder-1"), {
        privacy: "private",
        role: "builder",
      });
      await setDoc(
        doc(ctx.firestore(), "builders/builder-1/projects/project-1"),
        {
          title: "Owned project",
          privacy: "private",
          coOwnerIds: ["builder-2"],
          collaboratorIds: [],
          shareToken: "server-token",
          createdAt: new Date(),
          lastActiveAt: new Date(),
        },
      );
    });

    const ownerDb = testEnv.authenticatedContext("builder-1").firestore();
    const coOwnerDb = testEnv.authenticatedContext("builder-2").firestore();
    const outsiderDb = testEnv.authenticatedContext("builder-3").firestore();
    const projectRef = doc(ownerDb, "builders/builder-1/projects/project-1");

    await assertSucceeds(
      setDoc(projectRef, { title: "Updated title" }, { merge: true }),
    );
    await assertSucceeds(
      setDoc(
        doc(coOwnerDb, "builders/builder-1/projects/project-1"),
        { title: "Co-owner edit" },
        { merge: true },
      ),
    );
    await assertSucceeds(
      setDoc(
        projectRef,
        {
          evidenceBindings: {
            githubRepo: "builder/project",
            customUrls: ["https://example.com/proof"],
          },
        },
        { merge: true },
      ),
    );

    await expect(
      assertFails(
        setDoc(projectRef, { shareToken: "forged-token" }, { merge: true }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(
          projectRef,
          { applicationAssets: { resumeBullet: "Retired" } },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(
          projectRef,
          { evidenceBindings: { instagramHandle: "retired" } },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();
    // Privacy transitions are server-owned so leaving link mode can clear the
    // credential atomically; direct clients cannot retain a stale token.
    await expect(
      assertFails(setDoc(projectRef, { privacy: "private" }, { merge: true })),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(projectRef, { coOwnerIds: ["builder-3"] }, { merge: true }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(ownerDb, "builders/builder-1/projects/project-new"), {
          title: "Client-created project",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(
          doc(outsiderDb, "builders/builder-1/projects/project-1"),
          { title: "Not yours" },
          { merge: true },
        ),
      ),
    ).resolves.toBeDefined();
  });

  it("closes direct client access for feature requests, opportunities, and invites", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "feature-requests/request-1"), {
        userId: "builder-1",
        category: "workflow",
        request: "Keep this private",
        status: "new",
      });
      await setDoc(doc(ctx.firestore(), "opportunities/opportunity-1"), {
        title: "Curated opportunity",
        createdBy: "server",
      });
      await setDoc(doc(ctx.firestore(), "projectInvites/legacy-1"), {
        inviterId: "builder-1",
        status: "pending",
      });
      await setDoc(doc(ctx.firestore(), "project_invites/invite-1"), {
        inviterId: "builder-1",
        inviteeEmail: "builder@example.com",
        inviteToken: "secret",
        status: "pending",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const userDb = testEnv.authenticatedContext("builder-1").firestore();
    const adminDb = testEnv
      .authenticatedContext("admin-1", { admin: true })
      .firestore();

    await expect(
      assertFails(getDoc(doc(userDb, "feature-requests/request-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(getDoc(doc(adminDb, "feature-requests/request-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(userDb, "feature-requests/request-2"), {
          userId: "builder-1",
          category: "workflow",
          request: "Client write",
          status: "new",
        }),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertFails(getDoc(doc(anonDb, "opportunities/opportunity-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(adminDb, "opportunities/opportunity-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(userDb, "opportunities/opportunity-2"), {
          title: "Forged opportunity",
        }),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertFails(getDoc(doc(userDb, "projectInvites/legacy-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(userDb, "projectInvites/legacy-2"), {
          inviterId: "builder-1",
          status: "pending",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(userDb, "project_invites/invite-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(userDb, "project_invites/invite-2"), {
          inviterId: "builder-1",
          status: "pending",
        }),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps vouch documents and redemption tokens server-only", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "builders/public-builder"), {
        privacy: "public",
        role: "builder",
      });
      await setDoc(doc(ctx.firestore(), "vouches/vouch-1"), {
        builderId: "public-builder",
        token: "secret-redemption-token",
        completedAt: null,
      });
      await setDoc(
        doc(ctx.firestore(), "vouchTokens/secret-redemption-token"),
        {
          builderId: "public-builder",
          vouchId: "vouch-1",
        },
      );
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const ownerDb = testEnv.authenticatedContext("public-builder").firestore();
    await expect(
      assertFails(getDoc(doc(anonDb, "vouches/vouch-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(getDoc(doc(ownerDb, "vouches/vouch-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(ownerDb, "vouchTokens/secret-redemption-token"))),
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

  it("keeps cohort interest and legacy waitlist data Admin-SDK-only", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "cohortInterest/ci_opaque"), {
        email: "private@example.com",
        status: "active",
      });
      await setDoc(doc(ctx.firestore(), "cohortWaitlist/legacy"), {
        email: "legacy@example.com",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const adminDb = testEnv
      .authenticatedContext("admin-1", { admin: true })
      .firestore();

    await expect(
      assertFails(getDoc(doc(anonDb, "cohortInterest/ci_opaque"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(adminDb, "cohortInterest/ci_opaque"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(adminDb, "cohortWaitlist/legacy"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(adminDb, "cohortInterest/ci_client"), {
          email: "should-not-write@example.com",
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

  it("keeps session meeting details inside the confirmed room", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "cohorts/cohort-1"), {
        name: "Buffalo · Fall 2026",
        status: "active",
      });
      await setDoc(doc(ctx.firestore(), "memberships/cohort-1:builder-1"), {
        builderId: "builder-1",
        cohortId: "cohort-1",
        status: "active",
      });
      await setDoc(
        doc(ctx.firestore(), "cohorts/cohort-1/sessions/session-1"),
        { meetingUrl: "https://example.com/private-room", status: "scheduled" },
      );
    });

    const memberDb = testEnv.authenticatedContext("builder-1").firestore();
    const outsiderDb = testEnv.authenticatedContext("builder-2").firestore();
    await expect(
      assertSucceeds(
        getDoc(doc(memberDb, "cohorts/cohort-1/sessions/session-1")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getDoc(doc(outsiderDb, "cohorts/cohort-1/sessions/session-1")),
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

  it("closes the obsolete top-level milestones surface", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "milestones/legacy-milestone"), {
        userId: "builder-1",
        title: "Legacy milestone",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const ownerDb = testEnv.authenticatedContext("builder-1").firestore();

    await expect(
      assertFails(getDoc(doc(anonDb, "milestones/legacy-milestone"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(ownerDb, "milestones/legacy-milestone"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        setDoc(doc(ownerDb, "milestones/legacy-new"), {
          userId: "builder-1",
          title: "Should stay closed",
        }),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps legacy class ownership immutable", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "classes/class-1"), {
        ownerId: "teacher-1",
        teacherCode: "teacher-code",
        studentIds: ["student-1"],
      });
    });

    const ownerDb = testEnv.authenticatedContext("teacher-1").firestore();
    const attackerDb = testEnv.authenticatedContext("attacker").firestore();

    await expect(
      assertSucceeds(
        updateDoc(doc(ownerDb, "classes/class-1"), {
          teacherCode: "updated-code",
        }),
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertFails(
        updateDoc(doc(attackerDb, "classes/class-1"), {
          ownerId: "attacker",
        }),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps analytics and configuration admin-only", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "analytics/page-view-1"), {
        uid: "builder-1",
        path: "/private",
      });
      await setDoc(doc(ctx.firestore(), "config/runtime"), {
        internalKey: "server-only",
      });
    });

    const userDb = testEnv.authenticatedContext("builder-1").firestore();
    const adminDb = testEnv
      .authenticatedContext("admin-1", { admin: true })
      .firestore();

    await expect(
      assertFails(getDoc(doc(userDb, "analytics/page-view-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getDoc(doc(userDb, "config/runtime"))),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(getDoc(doc(adminDb, "analytics/page-view-1"))),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(getDoc(doc(adminDb, "config/runtime"))),
    ).resolves.toBeDefined();
  });

  it("scopes legacy pod reads and comments to explicit pod authority", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "pods/pod-1"), {
        ownerId: "owner-1",
        memberIds: ["member-1"],
        privateNotes: "do not expose",
      });
      await setDoc(doc(ctx.firestore(), "pods/pod-1/comments/comment-1"), {
        userId: "member-1",
        content: "Member-only discussion",
      });
    });

    const ownerDb = testEnv.authenticatedContext("owner-1").firestore();
    const memberDb = testEnv.authenticatedContext("member-1").firestore();
    const outsiderDb = testEnv.authenticatedContext("outsider").firestore();
    const anonymousDb = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(ownerDb, "pods/pod-1")));
    await assertSucceeds(getDoc(doc(memberDb, "pods/pod-1")));
    await assertFails(getDoc(doc(outsiderDb, "pods/pod-1")));
    await assertFails(getDoc(doc(anonymousDb, "pods/pod-1")));

    await assertSucceeds(
      getDoc(doc(memberDb, "pods/pod-1/comments/comment-1")),
    );
    await assertFails(getDoc(doc(outsiderDb, "pods/pod-1/comments/comment-1")));
    await assertFails(
      addDoc(collection(outsiderDb, "pods/pod-1/comments"), {
        userId: "outsider",
        content: "Unauthorized comment",
      }),
    );
    await assertSucceeds(
      addDoc(collection(memberDb, "pods/pod-1/comments"), {
        userId: "member-1",
        content: "Authorized comment",
      }),
    );
  });
});
