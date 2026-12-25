import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;

const ACTIVE_SERVER_OWNED_PATHS = [
  "users/owner",
  "builders/owner",
  "builders/owner/projects/project-1",
  "builders/owner/workEntries/entry-1",
  "applications/application-1",
  "cohortInterest/interest-1",
  "organizations/organization-1",
  "organizationsV2/organization-1",
  "projectEngagements/engagement-1",
  "vouches/vouch-1",
  "vouchTokens/token-1",
  "eventClaims/claim-1",
  "eventSources/source-abc123",
  "eventRecords/pitch-night-2026-10-14",
  "project_invites/invite-1",
  "systemLogs/log-1",
  "builders/owner/savedSearches/search-1",
  "builders/owner/privateContext/alerts",
  "searchDemand/signal-1",
  "searchDemandReports/latest",
  // Sealed source keys: read only by the server's reader, never a browser.
  "recordSourceSecrets/source-1",
  // Teams (12/14): read and changed only through /api/teams.
  "teams/team-1",
  "teamMembers/team-1_owner",
  "teamInvites/invite-hash-1",
  "teamValues/team-1_column-1_project-1",
  "recordTeamLinks/project-1",
  // Handoffs (12/14): read and changed only through the handoff APIs.
  "recordHandoffs/handoff-1",
  // Dated photos (12/25): read and changed only through /api/projects/:id/photos.
  "recordPhotos/photo-1",
  // Order pages and orders (12/25): read and changed only through their APIs.
  "recordOrderPages/project-1",
  "recordOrders/order-1",
  // What a project looks for, who its people asked, and where their agents
  // are called (12/25): only through /api/projects/:id/scout and MCP.
  "recordScouts/project-1",
  "recordScoutAnswers/answer-1",
  "recordEventCalls/sub_1",
] as const;

const RETIRED_PATHS = [
  "workspaces/workspace-1",
  "groups/group-1",
  "edWorkspaces/workspace-1",
  "educatorVerifications/verification-1",
  "classes/class-1",
  "classes/class-1/assignments/assignment-1",
  "teachers/teacher-1",
  "submissions/submission-1",
  "comments/comment-1",
  "analytics/event-1",
  "user_activity/owner/logs/log-1",
  "config/runtime",
  "feature-requests/request-1",
  "featureRequests/request-1",
  "accessRequests/request-1",
  "twentySixResources/resource-1",
  "builders/owner/milestones/milestone-1",
  "builders/owner/metrics/metric-1",
  "builders/owner/evidenceSources/source-1",
  "builders/owner/savedOpportunities/opportunity-1",
  "opportunities/opportunity-1",
  "opportunityClicks/click-1",
  "cohortWaitlist/waitlist-1",
  "cohorts/cohort-1",
  "cohorts/cohort-1/sessions/session-1",
  "memberships/membership-1",
  "pods/pod-1",
  "pods/pod-1/comments/comment-1",
  "milestones/milestone-1",
  "chapters/chapter-1",
  "chapters/chapter-1/sponsors/sponsor-1",
  "agentActions/action-1",
  "verifierFlags/flag-1",
  "inboundMessages/message-1",
  "employerMatches/match-1",
  "partnerAgreements/agreement-1",
  "adminActions/action-1",
  "operatorInteractions/operator-1",
  "operatorInteractions/operator-1/builders/builder-1",
  "cronRuns/run-1",
  "projectInvites/invite-1",
] as const;

describe("Firestore server-owned boundary", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-buffalo-rules",
      firestore: { rules: await readFile("../../firestore.rules", "utf8") },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  async function seed(paths: readonly string[]) {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      for (const path of paths) {
        await setDoc(doc(context.firestore(), path), { retained: true });
      }
    });
  }

  async function expectClosed(paths: readonly string[]) {
    const ownerDb = testEnv.authenticatedContext("owner").firestore();
    const adminDb = testEnv
      .authenticatedContext("admin", { admin: true })
      .firestore();

    for (const path of paths) {
      await assertFails(getDoc(doc(ownerDb, path)));
      await assertFails(
        setDoc(doc(adminDb, path), { clientMutation: true }, { merge: true }),
      );
    }
  }

  it("keeps current product records behind Admin-SDK APIs", async () => {
    await seed(ACTIVE_SERVER_OWNED_PATHS);
    await expectClosed(ACTIVE_SERVER_OWNED_PATHS);
  });

  it("keeps a team closed to its own members' browsers", async () => {
    // The member's own documents, naming them, still open nothing client-side.
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "teams/team-1"), { name: "Studio" });
      await setDoc(doc(db, "teamMembers/team-1_owner"), {
        teamId: "team-1",
        uid: "owner",
        role: "owner",
      });
      await setDoc(doc(db, "teamValues/team-1_column-1_project-1"), {
        teamId: "team-1",
        byUid: "owner",
        value: "Friday",
      });
    });
    const memberDb = testEnv.authenticatedContext("owner").firestore();
    for (const path of [
      "teams/team-1",
      "teamMembers/team-1_owner",
      "teamValues/team-1_column-1_project-1",
    ]) {
      await assertFails(getDoc(doc(memberDb, path)));
      await assertFails(setDoc(doc(memberDb, path), { role: "owner" }));
    }
    await assertFails(
      setDoc(doc(memberDb, "teamMembers/team-1_intruder"), {
        teamId: "team-1",
        uid: "intruder",
        role: "owner",
      }),
    );
  });

  it("keeps retained product namespaces tombstoned", async () => {
    await seed(RETIRED_PATHS);
    await expectClosed(RETIRED_PATHS);
  });

  it("denies anonymous and arbitrary future browser access by default", async () => {
    await seed(["futureDomain/document-1"]);
    const anonymousDb = testEnv.unauthenticatedContext().firestore();
    const ownerDb = testEnv.authenticatedContext("owner").firestore();

    await assertFails(getDoc(doc(anonymousDb, "futureDomain/document-1")));
    await assertFails(
      setDoc(doc(ownerDb, "futureDomain/document-2"), { invented: true }),
    );
  });
});
