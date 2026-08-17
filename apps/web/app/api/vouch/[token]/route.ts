import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import {
  getBuilder,
  getVouchByToken,
  redeemVouch,
} from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { getProject } from "@/services/projectService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ token: string }>;
}

type TokenState =
  | { state: "missing" }
  | { state: "active"; note?: string }
  | { state: "expired"; note?: string }
  | { state: "revoked"; note?: string }
  | { state: "redeemed"; note?: string; redeemedVouchId?: string };

async function getTokenState(token: string): Promise<TokenState> {
  const snap = await adminDb.collection("vouchTokens").doc(token).get();
  if (!snap.exists) {
    return { state: "missing" };
  }

  const data = snap.data() as Record<string, unknown>;
  const note =
    typeof data["note"] === "string" && data["note"].trim().length > 0
      ? data["note"].trim()
      : undefined;
  const redeemedVouchId = data["redeemedVouchId"];
  if (data["revokedAt"]) {
    return { state: "revoked", note };
  }
  if (
    data["redeemed"] === true ||
    (typeof redeemedVouchId === "string" && redeemedVouchId.length > 0)
  ) {
    return {
      state: "redeemed",
      note,
      ...(typeof redeemedVouchId === "string" ? { redeemedVouchId } : {}),
    };
  }

  const expiresAt = data["expiresAt"] as
    | Date
    | string
    | number
    | { toDate?: () => Date }
    | undefined;
  const expiresAtDate =
    expiresAt instanceof Date
      ? expiresAt
      : typeof expiresAt === "string" || typeof expiresAt === "number"
        ? new Date(expiresAt)
        : expiresAt?.toDate?.();

  if (expiresAtDate && expiresAtDate.getTime() <= Date.now()) {
    return { state: "expired", note };
  }

  return { state: "active", note };
}

export async function GET(request: Request, { params }: Params) {
  const limited = await enforce("api.vouch-read-public", ipIdentifier(request));
  if (limited) {
    return limited;
  }

  const { token } = await params;

  try {
    const vouch = await getVouchByToken(token);
    if (!vouch) {
      return NextResponse.json(
        { error: "Vouch not found", reason: "expired" },
        { status: 404 },
      );
    }
    const builder = await getBuilder(vouch.builderId);
    const project = vouch.projectId
      ? await getProject(vouch.builderId, vouch.projectId)
      : null;
    const projectName =
      typeof project?.title === "string" ? project.title : null;
    const publicPageUrl = builder?.handle
      ? `/b/${builder.handle}${vouch.projectId ? `/${vouch.projectId}` : ""}`
      : null;
    const tokenState = await getTokenState(token);
    const witnessNote =
      tokenState.state === "missing" ? null : (tokenState.note ?? null);
    if (tokenState.state === "missing") {
      return NextResponse.json(
        { error: "Vouch link not found", reason: "missing" },
        { status: 404 },
      );
    }
    if (tokenState.state === "expired" || tokenState.state === "revoked") {
      return NextResponse.json(
        {
          error: "Vouch link expired",
          reason: tokenState.state,
          builderName: builder?.name ?? "a Buffalo Builder",
          projectName,
          publicPageUrl,
          witnessNote,
        },
        { status: 410 },
      );
    }
    if (vouch.completedAt) {
      return NextResponse.json(
        {
          error: "Vouch already submitted",
          reason: "already_submitted",
          builderName: builder?.name ?? "a Buffalo Builder",
          projectName,
          publicPageUrl,
          witnessNote,
        },
        { status: 410 },
      );
    }

    return NextResponse.json({
      builderName: builder?.name ?? "a Buffalo Builder",
      builderAvatarUrl: builder?.avatarUrl ?? null,
      projectName,
      publicPageUrl,
      witnessNote,
    });
  } catch (err) {
    logger.error("Error fetching vouch:", err);
    return NextResponse.json(
      { error: "Failed to fetch vouch" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: Params) {
  const limited = await enforce("api.vouch-public", ipIdentifier(request));
  if (limited) {
    return limited;
  }

  const { token } = await params;

  try {
    const vouch = await getVouchByToken(token);
    if (!vouch) {
      return NextResponse.json({ error: "Vouch not found" }, { status: 404 });
    }
    if (vouch.completedAt) {
      return NextResponse.json(
        { error: "This vouch has already been submitted" },
        { status: 400 },
      );
    }

    const tokenState = await getTokenState(token);
    if (tokenState.state === "missing") {
      return NextResponse.json(
        { error: "This vouch link is no longer active", reason: "missing" },
        { status: 404 },
      );
    }
    if (tokenState.state === "expired" || tokenState.state === "revoked") {
      return NextResponse.json(
        {
          error: "This vouch link is no longer active. Ask for a fresh link.",
          reason: tokenState.state,
        },
        { status: 410 },
      );
    }
    if (tokenState.state === "redeemed") {
      return NextResponse.json(
        {
          error: "This vouch has already been submitted",
          reason: "already_submitted",
        },
        { status: 400 },
      );
    }

    const body = (await request.json()) as {
      authorName?: string;
      authorRole?: string;
      text?: string;
      relationship?: string;
      contribution?: string;
      outcome?: string;
    };

    const authorName = body.authorName?.trim();
    const authorRole = body.authorRole?.trim();
    const relationship = body.relationship?.trim();
    const contribution = body.contribution?.trim();
    const outcome = body.outcome?.trim();
    // Compose `text` for backward-compat consumers (project page renders this).
    const text =
      body.text?.trim() || [contribution, outcome].filter(Boolean).join("\n\n");

    // A vouch needs who you are, how you know them, and what you saw. Role
    // and outcome strengthen it but must not gate a favor-doer's submit.
    if (!authorName || !relationship || !contribution) {
      return NextResponse.json(
        {
          error:
            "Required: your name, how you know them, and what you saw them do",
        },
        { status: 400 },
      );
    }

    if (contribution.length > 200) {
      return NextResponse.json(
        { error: "Contribution must be 200 characters or less" },
        { status: 400 },
      );
    }

    if (outcome && outcome.length > 300) {
      return NextResponse.json(
        { error: "Outcome must be 300 characters or less" },
        { status: 400 },
      );
    }

    const redemption = await redeemVouch(token, vouch.id, {
      authorName,
      authorRole: authorRole ?? "",
      text,
      relationship,
      contribution,
      ...(outcome ? { outcome } : {}),
    });
    if (!redemption.ok) {
      // Lost the race to a concurrent submit (or a retry after a partial write).
      return NextResponse.json(
        {
          error: "This vouch has already been submitted",
          reason: "already_submitted",
        },
        { status: 400 },
      );
    }

    // Day-One funnel: vouch completed (the validation loop closing). Fired only
    // on a genuine redemption, never on the already-redeemed race branch above.
    await recordDiscoveryEvent("vouch_completed", {
      builderId: vouch.builderId,
      vouchId: vouch.id,
      ...(vouch.projectId ? { projectId: vouch.projectId } : {}),
    });

    const builder = await getBuilder(vouch.builderId);
    const publicPageUrl = builder?.handle
      ? `/b/${builder.handle}${vouch.projectId ? `/${vouch.projectId}` : ""}`
      : null;
    return NextResponse.json({
      success: true,
      builderName: builder?.name ?? "the builder",
      projectId: vouch.projectId ?? null,
      publicPageUrl,
    });
  } catch (err) {
    logger.error("Error submitting vouch:", err);
    return NextResponse.json(
      { error: "Failed to submit vouch" },
      { status: 500 },
    );
  }
}
