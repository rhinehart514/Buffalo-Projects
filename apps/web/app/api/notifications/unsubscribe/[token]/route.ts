import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import {
  verifyUnsubscribeToken,
  templateToPreferenceField,
} from "@/lib/unsubscribeToken";
import { adminDb } from "@/services/firebaseAdmin";

interface RouteParams {
  params: Promise<{ token: string }>;
}

/**
 * POST /api/notifications/unsubscribe/[token]
 * One-click unsubscribe from email. No auth required (token is proof).
 */
export async function POST(_request: Request, { params }: RouteParams) {
  const { token } = await params;

  const result = verifyUnsubscribeToken(token);
  if (!result.valid) {
    const status = result.error === "expired" ? 410 : 400;
    const message =
      result.error === "expired"
        ? "This unsubscribe link has expired"
        : "Invalid unsubscribe link";
    return NextResponse.json(
      { error: message, code: `UNSUBSCRIBE_${result.error.toUpperCase()}` },
      { status },
    );
  }

  const { builderId, templateKey } = result.data;
  const prefRef = adminDb
    .collection("builders")
    .doc(builderId)
    .collection("notificationPrefs")
    .doc("default");

  if (templateKey === "global") {
    // Turn off all non-transactional email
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
  } else {
    // Turn off specific preference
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

  // Redirect to confirmation page
  const baseUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "https://buffaloprojects.com";
  return NextResponse.redirect(`${baseUrl}/unsubscribed?t=${templateKey}`, {
    status: 302,
  });
}

// Also support GET for browser link clicks
export const GET = POST;
