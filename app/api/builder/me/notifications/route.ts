import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import type { NotificationPreference } from "@/types/accelerator";

const PreferencePatch = z.object({
  email: z
    .object({
      transactional: z.literal(true).optional(), // Cannot disable
      coachDrafts: z.boolean().optional(),
      podActivity: z.boolean().optional(),
      vouchRequests: z.boolean().optional(),
      viewNotifications: z.boolean().optional(),
      weeklyDigest: z.boolean().optional(),
      alumniNetwork: z.boolean().optional(),
      sessionReminders: z.boolean().optional(),
      opportunityMatches: z.boolean().optional(),
      marketing: z.boolean().optional(),
    })
    .optional(),
  sms: z
    .object({
      enabled: z.boolean().optional(),
      driftNudge: z.boolean().optional(),
      demoDayReminder: z.boolean().optional(),
    })
    .optional(),
  quietHours: z
    .object({
      start: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .optional(),
      end: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .optional(),
      timezone: z.string().optional(),
    })
    .optional(),
});

/**
 * GET /api/builder/me/notifications
 * Returns current notification preferences.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  const ref = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("notificationPrefs")
    .doc("default");
  const snap = await ref.get();

  if (!snap.exists) {
    // Return defaults
    const defaults: NotificationPreference = {
      builderId: decoded.uid,
      email: {
        transactional: true,
        coachDrafts: true,
        podActivity: false,
        vouchRequests: true,
        viewNotifications: true,
        weeklyDigest: true,
        alumniNetwork: false,
        sessionReminders: true,
        opportunityMatches: true,
        marketing: false,
      },
      sms: {
        enabled: false,
        phoneVerified: false,
        driftNudge: false,
        demoDayReminder: false,
      },
      updatedAt: new Date(),
    };
    return NextResponse.json({ preferences: defaults });
  }

  return NextResponse.json({ preferences: snap.data() });
}

/**
 * PATCH /api/builder/me/notifications
 * Update notification preferences.
 */
export async function PATCH(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  const raw: unknown = await request.json().catch(() => null);
  const parsed = PreferencePatch.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid preferences",
        code: "INVALID_PREFERENCES",
        details: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  // Note: transactional is constrained to literal true in the schema,
  // so it cannot be set to false. This ensures it's always enabled.

  const ref = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("notificationPrefs")
    .doc("default");

  // Build update object with dot notation for nested fields
  const updates: Record<string, unknown> = {
    builderId: decoded.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (parsed.data.email) {
    for (const [key, value] of Object.entries(parsed.data.email)) {
      if (value !== undefined) {
        updates[`email.${key}`] = value;
      }
    }
  }
  if (parsed.data.sms) {
    for (const [key, value] of Object.entries(parsed.data.sms)) {
      if (value !== undefined) {
        updates[`sms.${key}`] = value;
      }
    }
  }
  if (parsed.data.quietHours) {
    for (const [key, value] of Object.entries(parsed.data.quietHours)) {
      if (value !== undefined) {
        updates[`quietHours.${key}`] = value;
      }
    }
  }

  await ref.set(updates, { merge: true });

  const updated = await ref.get();
  return NextResponse.json({ preferences: updated.data() });
}
