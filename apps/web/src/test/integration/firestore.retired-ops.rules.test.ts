import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;

describe("Firestore retired operational surfaces", () => {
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

  it("keeps retained legacy records closed after their product APIs retire", async () => {
    const paths = [
      "notifications/notification-1",
      "builders/owner/externalProjectRefs/ref-1",
      "builders/owner/metrics/metric-1",
      "builders/owner/rawWorkEvents/event-1",
      "builders/owner/notificationPrefs/preferences",
      "profile_view_aggregations/view-1",
      "page_views/view-1",
      "webhookDeliveries/delivery-1",
      "jobs/job-1",
      "contribution_requests/request-1",
    ];

    await testEnv.withSecurityRulesDisabled(async (context) => {
      for (const path of paths) {
        await setDoc(doc(context.firestore(), path), {
          builderId: "owner",
          userId: "owner",
        });
      }
    });

    const ownerDb = testEnv.authenticatedContext("owner").firestore();
    for (const path of paths) {
      await assertFails(getDoc(doc(ownerDb, path)));
    }
  });
});
