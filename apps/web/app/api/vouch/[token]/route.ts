import { vouchSubmissionSchema } from "@buffalo/schema";

import { getBuilder } from "@/builders/service";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { getProjectById } from "@/projects/repository";
import { logger } from "@/utils/logger";
import {
  getVouchByToken,
  getVouchTokenState,
  redeemVouch,
} from "@/vouches/vouchService";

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
      return jsonResponse(
        { error: "Vouch not found", reason: "expired" },
        { status: 404 },
      );
    }
    const tokenState = await getVouchTokenState(token, vouch);
    if (tokenState.state === "missing") {
      return jsonResponse(
        { error: "Vouch link not found", reason: "missing" },
        { status: 404 },
      );
    }
    const builder = await getBuilder(vouch.builderId);
    if (!builder || isBuilderAccountDisabled(builder)) {
      return jsonResponse(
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
      return jsonResponse(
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
      return jsonResponse(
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

    return jsonResponse({
      builderName: builder?.name ?? "a Buffalo Builder",
      builderAvatarUrl: builder?.avatarUrl ?? null,
      projectName,
      publicPageUrl,
      witnessNote,
    });
  } catch (err) {
    logger.error("Error fetching vouch:", err);
    return jsonResponse({ error: "Failed to fetch vouch" }, { status: 500 });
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
      return jsonResponse({ error: "Vouch not found" }, { status: 404 });
    }
    if (vouch.completedAt) {
      return jsonResponse(
        { error: "This vouch has already been submitted" },
        { status: 400 },
      );
    }

    const tokenState = await getVouchTokenState(token, vouch);
    if (tokenState.state === "missing") {
      return jsonResponse(
        { error: "This vouch link is no longer active", reason: "missing" },
        { status: 404 },
      );
    }
    if (tokenState.state === "expired" || tokenState.state === "revoked") {
      return jsonResponse(
        {
          error: "This vouch link is no longer active. Ask for a fresh link.",
          reason: tokenState.state,
        },
        { status: 410 },
      );
    }
    if (tokenState.state === "redeemed") {
      return jsonResponse(
        {
          error: "This vouch has already been submitted",
          reason: "already_submitted",
        },
        { status: 400 },
      );
    }

    // Redemption stays anonymous. A witness has no account, so this cannot
    // stop a Builder who signs out first; it stops the ordinary mistake, and
    // the "not confirmed" label carries the rest. Nothing about who was signed
    // in is kept, so a vouch never implies the witness was checked.
    const subject = await verifyNetworkSubject(request);
    const project =
      subject && vouch.projectId
        ? await getProjectById(vouch.builderId, vouch.projectId)
        : null;
    if (
      subject &&
      (subject.uid === vouch.builderId ||
        project?.coOwnerIds?.includes(subject.uid))
    ) {
      return jsonResponse(
        {
          error:
            "You can't vouch for your own work. Send this link to someone who saw it.",
          reason: "self_vouch",
        },
        { status: 403 },
      );
    }

    const submission = vouchSubmissionSchema.safeParse(
      await readJsonBody(request).catch(() => null),
    );
    if (!submission.success) {
      return jsonResponse(
        { error: "Invalid vouch submission", reason: "invalid_submission" },
        { status: 400 },
      );
    }

    const redemption = await redeemVouch(token, vouch.id, submission.data);
    if (!redemption.ok) {
      if (redemption.reason === "invalid_submission") {
        return jsonResponse(
          { error: "Invalid vouch submission", reason: redemption.reason },
          { status: 400 },
        );
      }
      if (redemption.reason === "invalid_token") {
        return jsonResponse(
          {
            error: "This vouch link is no longer active. Ask for a fresh link.",
            reason: "invalid_token",
          },
          { status: 410 },
        );
      }
      // Lost the race to a concurrent submit (or a retry after a partial write).
      return jsonResponse(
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
    return jsonResponse({
      success: true,
      builderName: builder?.name ?? "the builder",
      projectId: vouch.projectId ?? null,
      publicPageUrl,
      // Shown once. Only its hash is kept, so it can't be shown again.
      takeBackPath: `/vouch/take-back/${redemption.takeBackSecret}`,
    });
  } catch (err) {
    logger.error("Error submitting vouch:", err);
    return jsonResponse({ error: "Failed to submit vouch" }, { status: 500 });
  }
}
