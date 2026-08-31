import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import {
  claimInvite,
  releaseInviteClaim,
  type ApplicationData,
} from "./inviteClaim";
import { isInviteExpired } from "./inviteExpiry";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { BuilderIdentityError } from "@/services/builderIdentityService";
import { createBuilder } from "@/services/domainService";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface JoinBody {
  token: string;
  password: string;
}

function noStoreJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "private, no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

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
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token required" }, { status: 400 });
  }

  const snapshot = await adminDb
    .collection("applications")
    .where("inviteToken", "==", token)
    .limit(1)
    .get();

  if (snapshot.empty) {
    return NextResponse.json({ error: "Invalid token" }, { status: 404 });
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
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<JoinBody>;
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json(
        { error: "Token and password are required" },
        { status: 400 },
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }
    if (!/[A-Z]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain an uppercase letter" },
        { status: 400 },
      );
    }
    if (!/[a-z]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain a lowercase letter" },
        { status: 400 },
      );
    }
    if (!/[0-9]/.test(password)) {
      return NextResponse.json(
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
      return NextResponse.json({ error: "Invalid token" }, { status: 404 });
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
    logger.error("Join error:", err);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 },
    );
  }
}
