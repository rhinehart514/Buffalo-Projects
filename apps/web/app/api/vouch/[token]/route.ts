import { vouchSubmissionSchema } from "@buffalo/schema";
import { NextResponse } from "next/server";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { verifyNetworkSubject } from "@/lib/networkAuth";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { getProjectById } from "@/projects/repository";
import { getBuilder } from "@/services/domainService";
import {
  getVouchByToken,
  getVouchTokenState,
  redeemVouch,
} from "@/services/vouchService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ token: string }>;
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
    const tokenState = await getVouchTokenState(token, vouch);
    if (tokenState.state === "missing") {
      return NextResponse.json(
        { error: "Vouch link not found", reason: "missing" },
        { status: 404 },
      );
    }
    const builder = await getBuilder(vouch.builderId);
    if (!builder || isBuilderAccountDisabled(builder)) {
      return NextResponse.json(
        { error: "Vouch not found", reason: "missing" },
        { status: 404 },
      );
    }
    const project = vouch.projectId
      ? await getProjectById(vouch.builderId, vouch.projectId)
      : null;
    const projectName =
      typeof project?.title === "string" ? project.title : null;
    const publicPageUrl =
      publicProfilesOpen() && builder?.handle
        ? `/b/${builder.handle}${vouch.projectId ? `/${vouch.projectId}` : ""}`
        : null;
    const witnessNote = tokenState.note ?? null;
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

    const tokenState = await getVouchTokenState(token, vouch);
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

    // Redemption stays anonymous. A signed-in caller is checked only so a
    // Builder cannot vouch for themselves from their own session.
    if (request.headers.has("Authorization")) {
      const subject = await verifyNetworkSubject(request);
      if (subject?.uid === vouch.builderId) {
        return NextResponse.json(
          {
            error:
              "You can't vouch for your own work. Send this link to someone who saw it.",
            reason: "self_vouch",
          },
          { status: 403 },
        );
      }
    }

    const submission = vouchSubmissionSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!submission.success) {
      return NextResponse.json(
        { error: "Invalid vouch submission", reason: "invalid_submission" },
        { status: 400 },
      );
    }

    const redemption = await redeemVouch(token, vouch.id, submission.data);
    if (!redemption.ok) {
      if (redemption.reason === "invalid_submission") {
        return NextResponse.json(
          { error: "Invalid vouch submission", reason: redemption.reason },
          { status: 400 },
        );
      }
      if (redemption.reason === "invalid_token") {
        return NextResponse.json(
          {
            error: "This vouch link is no longer active. Ask for a fresh link.",
            reason: "invalid_token",
          },
          { status: 410 },
        );
      }
      // Lost the race to a concurrent submit (or a retry after a partial write).
      return NextResponse.json(
        {
          error: "This vouch has already been submitted",
          reason: "already_submitted",
        },
        { status: 400 },
      );
    }

    const builder = await getBuilder(vouch.builderId);
    const publicPageUrl =
      publicProfilesOpen() && builder?.handle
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
