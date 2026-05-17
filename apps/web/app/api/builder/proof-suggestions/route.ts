import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { getProjects } from "@/services/projectService";
import {
  buildProofSuggestionDraft,
  createProofSuggestion,
  getProofSuggestions,
} from "@/services/proofSuggestionService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50"), 100);
  const validStatus =
    status === "pending" || status === "approved" || status === "rejected"
      ? status
      : undefined;

  try {
    const suggestions = await getProofSuggestions(decoded.uid, {
      status: validStatus,
      limit,
    });
    return NextResponse.json({ suggestions });
  } catch (err) {
    logger.error("Failed to load project suggestions:", err);
    return NextResponse.json(
      { error: "Could not load project suggestions." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    input?: string;
    projectId?: string;
    mode?: string;
  };

  if (!body.input?.trim()) {
    return NextResponse.json({ error: "Input is required" }, { status: 400 });
  }

  try {
    const projects = await getProjects(decoded.uid);
    const draft = buildProofSuggestionDraft({
      input: body.input,
      projectId: body.projectId,
      mode: body.mode,
      projects,
    });
    const suggestion = await createProofSuggestion(decoded.uid, draft);
    return NextResponse.json({ suggestion }, { status: 201 });
  } catch (err) {
    logger.error("Failed to create project suggestion:", err);
    return NextResponse.json(
      { error: "Could not draft project suggestion." },
      { status: 500 },
    );
  }
}
