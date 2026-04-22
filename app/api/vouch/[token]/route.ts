import { NextResponse } from "next/server";

import {
  getBuilder,
  getVouchByToken,
  completeVouch,
} from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;

  try {
    const vouch = await getVouchByToken(token);
    if (!vouch || vouch.completedAt) {
      return NextResponse.json(
        { error: "Vouch not found or already completed" },
        { status: 404 },
      );
    }

    const builder = await getBuilder(vouch.builderId);
    return NextResponse.json({
      builderName: builder?.name ?? "a Buffalo Builder",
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
      return NextResponse.json(
        { error: "Vouch not found" },
        { status: 404 },
      );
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
    };

    const authorName = body.authorName?.trim();
    const authorRole = body.authorRole?.trim();
    const text = body.text?.trim();

    if (!authorName || !authorRole || !text) {
      return NextResponse.json(
        { error: "All fields are required: authorName, authorRole, text" },
        { status: 400 },
      );
    }

    if (text.length > 500) {
      return NextResponse.json(
        { error: "Vouch text must be 500 characters or less" },
        { status: 400 },
      );
    }

    await completeVouch(token, { authorName, authorRole, text });

    const builder = await getBuilder(vouch.builderId);
    return NextResponse.json({
      success: true,
      builderName: builder?.name ?? "the builder",
    });
  } catch (err) {
    logger.error("Error submitting vouch:", err);
    return NextResponse.json(
      { error: "Failed to submit vouch" },
      { status: 500 },
    );
  }
}
