import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import type { NotificationPreference } from "@/types/domain";
import { logger } from "@/utils/logger";

const PreferencePatch = z.object({
  email: z
    .object({
      transactional: z.literal(true).optional(), // Cannot disable
      coachDrafts: z.boolean().optional(),
      vouchRequests: z.boolean().optional(),
      viewNotifications: z.boolean().optional(),
      weeklyDigest: z.boolean().optional(),
      alumniNetwork: z.boolean().optional(),
      marketing: z.boolean().optional(),
    })
    .strict()
    .optional(),
}).strict();

const StoredPreference = z
  .object({
    builderId: z.string().optional(),
    email: z
      .object({
        transactional: z.boolean().optional(),
        coachDrafts: z.boolean().optional(),
        podActivity: z.boolean().optional(),
        vouchRequests: z.boolean().optional(),
        viewNotifications: z.boolean().optional(),
        weeklyDigest: z.boolean().optional(),
        alumniNetwork: z.boolean().optional(),
        marketing: z.boolean().optional(),
      })
      .strict()
      .optional(),
    updatedAt: z.unknown().optional(),
  })
  .strict();

type PreferencesResponse =
  | { preferences: NotificationPreference }
  | { error: string; code?: string; details?: z.ZodIssue[] };
type StoredPreferenceValue = z.input<typeof StoredPreference> | undefined;
type PreferenceUpdates = {
  builderId: string;
  updatedAt: ReturnType<typeof FieldValue.serverTimestamp>;
  "email.transactional"?: boolean;
  "email.coachDrafts"?: boolean;
  "email.vouchRequests"?: boolean;
  "email.viewNotifications"?: boolean;
  "email.weeklyDigest"?: boolean;
  "email.alumniNetwork"?: boolean;
  "email.marketing"?: boolean;
};

function privateJson(body: PreferencesResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function defaultPreferences(builderId: string): NotificationPreference {
  return {
    builderId,
    email: {
      transactional: true,
      coachDrafts: true,
      podActivity: false,
      vouchRequests: true,
      viewNotifications: true,
      weeklyDigest: true,
      alumniNetwork: false,
      marketing: false,
    },
    updatedAt: new Date(),
  };
}

function normalizePreferences(
  builderId: string,
  value: StoredPreferenceValue,
): NotificationPreference {
  const parsed = StoredPreference.safeParse(value);
  if (!parsed.success) {
    return defaultPreferences(builderId);
  }

  const email = parsed.data.email;
  return {
    builderId,
    email: {
      transactional: true,
      coachDrafts: email?.coachDrafts ?? true,
      podActivity: email?.podActivity ?? false,
      vouchRequests: email?.vouchRequests ?? true,
      viewNotifications: email?.viewNotifications ?? true,
      weeklyDigest: email?.weeklyDigest ?? true,
      alumniNetwork: email?.alumniNetwork ?? false,
      marketing: email?.marketing ?? false,
    },
    updatedAt:
      parsed.data.updatedAt instanceof Date
        ? parsed.data.updatedAt
        : new Date(),
  };
}

/**
 * GET /api/builder/me/notifications
 * Returns current notification preferences.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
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
  let snap;
  try {
    snap = await ref.get();
  } catch (error) {
    logger.error("Failed to load notification preferences", error);
    return privateJson(
      { error: "Failed to load notification preferences" },
      500,
    );
  }

  if (!snap.exists) {
    return privateJson({ preferences: defaultPreferences(decoded.uid) });
  }

  return privateJson({
    preferences: normalizePreferences(decoded.uid, snap.data()),
  });
}

/**
 * PATCH /api/builder/me/notifications
 * Update notification preferences.
 */
export async function PATCH(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  const raw: unknown = await request.json().catch(() => null);
  const parsed = PreferencePatch.safeParse(raw);
  if (!parsed.success) {
    return privateJson(
      {
        error: "Invalid preferences",
        code: "INVALID_PREFERENCES",
        details: parsed.error.issues,
      },
      400,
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
  const updates: PreferenceUpdates = {
    builderId: decoded.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  const email = parsed.data.email;
  if (email) {
    if (email.transactional !== undefined) {
      updates["email.transactional"] = email.transactional;
    }
    if (email.coachDrafts !== undefined) {
      updates["email.coachDrafts"] = email.coachDrafts;
    }
    if (email.vouchRequests !== undefined) {
      updates["email.vouchRequests"] = email.vouchRequests;
    }
    if (email.viewNotifications !== undefined) {
      updates["email.viewNotifications"] = email.viewNotifications;
    }
    if (email.weeklyDigest !== undefined) {
      updates["email.weeklyDigest"] = email.weeklyDigest;
    }
    if (email.alumniNetwork !== undefined) {
      updates["email.alumniNetwork"] = email.alumniNetwork;
    }
    if (email.marketing !== undefined) {
      updates["email.marketing"] = email.marketing;
    }
  }

  try {
    await ref.set(updates, { merge: true });
    const updated = await ref.get();
    return privateJson({
      preferences: normalizePreferences(decoded.uid, updated.data()),
    });
  } catch (error) {
    logger.error("Failed to save notification preferences", error);
    return privateJson(
      { error: "Failed to save notification preferences" },
      500,
    );
  }
}
