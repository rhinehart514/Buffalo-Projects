import { FieldValue } from "firebase-admin/firestore";

import { createNotificationUnsubscribeHandlers } from "./handler";

import {
  templateToPreferenceField,
  verifyUnsubscribeToken,
} from "@/lib/unsubscribeToken";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";

async function updatePreference(builderId: string, templateKey: string) {
  const prefRef = adminDb
    .collection("builders")
    .doc(builderId)
    .collection("notificationPrefs")
    .doc("default");

  if (templateKey === "global") {
    await prefRef.set(
      {
        email: {
          weeklyDigest: false,
          viewNotifications: false,
          coachDrafts: false,
          podActivity: false,
          vouchRequests: false,
          alumniNetwork: false,
        },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return;
  }

  const field = templateToPreferenceField(templateKey);
  if (field && field.path !== "all") {
    await prefRef.set(
      {
        [field.path]: false,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  }
}

export const { GET, POST } = createNotificationUnsubscribeHandlers({
  siteUrl: getSiteUrl(),
  updatePreference,
  verifyToken: verifyUnsubscribeToken,
});
