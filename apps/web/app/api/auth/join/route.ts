import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";

import {
  claimInvite,
  releaseInviteClaim,
  type ApplicationData,
} from "./inviteClaim";
import { isInviteExpired } from "./inviteExpiry";

import { readJsonBody } from "@/lib/http/body";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { privateNoStoreJson as noStoreJson } from "@/lib/http/noStoreJson";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { BuilderIdentityError } from "@/services/builderIdentityService";
import { createBuilder } from "@/services/domainService";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const joinBodySchema = z
  .object({
    token: z.string().min(1).max(500),
    password: z.string().min(1).max(1024),
  })
  .strict();

function normalizeTrack(track: string): "builder" | "operator" {
  if (track === "active-founder") {
    return "operator";
  }
  if (track === "pre-builder") {
    return "builder";
  }
  return track === "operator" ? "operator" : "builder";
}

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return jsonResponse({ error: "Token required" }, { status: 400 });
  }

  const snapshot = await adminDb
    .collection("applications")
    .where("inviteToken", "==", token)
    .limit(1)
    .get();

  if (snapshot.empty) {
    return jsonResponse({ error: "Invalid token" }, { status: 404 });
  }

  const appDoc = snapshot.docs[0]!;
  const appData = appDoc.data() as ApplicationData;

  if (appData.inviteStatus === "claimed") {
    return noStoreJson({ error: "Token already used" }, 400);
  }

  if (appData.inviteStatus === "claiming") {
    return noStoreJson({ error: "Token is currently being used" }, 409);
  }

  if (isInviteExpired(appData)) {
    return noStoreJson({ error: "Invite has expired" }, 400);
  }

  return noStoreJson({
    valid: true,
    email: appData.email,
    name: appData.name,
  });
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request);
  } catch {
    return noStoreJson({ error: "Invalid JSON body" }, 400);
  }
  const parsed = joinBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson({ error: "Token and password are required" }, 400);
  }
  const { token, password } = parsed.data;

  try {
    if (password.length < 8) {
      return jsonResponse(
        { error: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }
    if (!/[A-Z]/.test(password)) {
      return jsonResponse(
        { error: "Password must contain an uppercase letter" },
        { status: 400 },
      );
    }
    if (!/[a-z]/.test(password)) {
      return jsonResponse(
        { error: "Password must contain a lowercase letter" },
        { status: 400 },
      );
    }
    if (!/[0-9]/.test(password)) {
      return jsonResponse(
        { error: "Password must contain a number" },
        { status: 400 },
      );
    }

    const snapshot = await adminDb
      .collection("applications")
      .where("inviteToken", "==", token)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return jsonResponse({ error: "Invalid token" }, { status: 404 });
    }

    const appDoc = snapshot.docs[0]!;
    const claim = await claimInvite(appDoc.ref);
    if (!claim.ok) {
      return noStoreJson({ error: claim.error }, claim.status);
    }
    const { appData, claimId } = claim;

    const track = normalizeTrack(appData.track);

    // normalize email to prevent case-sensitive duplicates
    const normalizedEmail = appData.email.trim().toLowerCase();
    let userRecord: { uid: string } | null = null;
    try {
      userRecord = await adminAuth.createUser({
        email: normalizedEmail,
        password,
        displayName: appData.name,
      });

      let handle = appData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (handle.length < 3) {
        handle = `builder-${Date.now().toString(36).slice(-4)}`;
      }

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const candidate =
          attempt === 0
            ? handle
            : `${handle.slice(0, 25)}-${Date.now().toString(36).slice(-4)}${attempt}`;
        try {
          await createBuilder(
            {
              uid: userRecord.uid,
              name: appData.name,
              handle: candidate,
              email: normalizedEmail,
              track,
              role: "builder",
              mode: "solo",
              tags:
                track === "builder"
                  ? ["startup"]
                  : ["operations", "automation"],
            },
            {
              ref: appDoc.ref,
              data: {
                inviteStatus: "claimed",
                inviteClaimId: null,
                inviteClaimedAt: new Date(),
                claimedByUid: userRecord.uid,
                email: FieldValue.delete(),
                name: FieldValue.delete(),
                track: FieldValue.delete(),
                podId: FieldValue.delete(),
                whatToBuild: FieldValue.delete(),
                startupStatus: FieldValue.delete(),
                inviteToken: FieldValue.delete(),
              },
            },
          );
          break;
        } catch (error) {
          if (
            error instanceof BuilderIdentityError &&
            error.code === "HANDLE_TAKEN" &&
            attempt < 2
          ) {
            continue;
          }
          throw error;
        }
      }
    } catch (batchErr) {
      // Any failure after claiming must release the claim and remove the
      // partially-created Auth account so the invite can be retried safely.
      if (userRecord) {
        await adminAuth.deleteUser(userRecord.uid).catch(() => {
          /* cleanup best-effort */
        });
      }
      await releaseInviteClaim(appDoc.ref, claimId).catch(() => {
        /* cleanup best-effort */
      });
      throw batchErr;
    }

    const customToken = await adminAuth.createCustomToken(userRecord.uid);

    return noStoreJson({ customToken });
  } catch (err) {
    const code = z.object({ code: z.string() }).safeParse(err);
    if (code.success && code.data.code === "auth/email-already-exists") {
      return noStoreJson(
        { error: "An account already uses this email. Sign in instead." },
        409,
      );
    }
    logger.error("Join error:", err);
    return noStoreJson({ error: "Failed to create account" }, 500);
  }
}
