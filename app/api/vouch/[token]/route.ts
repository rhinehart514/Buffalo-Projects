import { NextResponse } from "next/server";

import {
  getBuilder,
  getVouchByToken,
  completeVouch,
} from "@/services/acceleratorService";
import { getProject } from "@/services/projectService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, { params }: Params) {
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
    const publicPageUrl = builder?.handle
      ? `/b/${builder.handle}${vouch.projectId ? `/${vouch.projectId}` : ""}`
      : null;
    if (vouch.completedAt) {
      return NextResponse.json(
        {
          error: "Vouch already submitted",
          reason: "already_submitted",
          builderName: builder?.name ?? "a Buffalo Builder",
          projectName: project?.title ?? null,
          publicPageUrl,
        },
        { status: 410 },
      );
    }

    return NextResponse.json({
      builderName: builder?.name ?? "a Buffalo Builder",
      builderAvatarUrl: builder?.avatarUrl ?? null,
      projectName: project?.title ?? null,
      publicPageUrl,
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

    if (
      !authorName ||
      !authorRole ||
      !relationship ||
      !contribution ||
      !outcome
    ) {
      return NextResponse.json(
        {
          error:
            "All fields are required: name, role, relationship, contribution, outcome",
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

    if (outcome.length > 300) {
      return NextResponse.json(
        { error: "Outcome must be 300 characters or less" },
        { status: 400 },
      );
    }

    await completeVouch(token, {
      authorName,
      authorRole,
      text,
      relationship,
      contribution,
      outcome,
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
