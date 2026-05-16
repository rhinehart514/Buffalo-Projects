import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import {
  approveProofSuggestion,
  rejectProofSuggestion,
  updateProofSuggestion,
} from "@/services/proofSuggestionService";
import type { ProofSuggestionKind } from "@/types/accelerator";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ suggestionId: string }>;
}

const KINDS: ProofSuggestionKind[] = ["milestone", "evidence", "claim", "use"];

export async function PATCH(request: Request, context: RouteContext) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { suggestionId } = await context.params;
  const body = (await request.json()) as {
    action?: "approve" | "reject" | "edit";
    title?: string;
    claim?: string;
    projectId?: string;
    evidenceUrls?: string[];
    skills?: string[];
    kind?: ProofSuggestionKind;
  };

  try {
    if (body.action === "approve") {
      const result = await approveProofSuggestion(decoded.uid, suggestionId);
      if (!result.suggestion) {
        return NextResponse.json(
          { error: "Suggestion not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(result);
    }

    if (body.action === "reject") {
      const suggestion = await rejectProofSuggestion(decoded.uid, suggestionId);
      if (!suggestion) {
        return NextResponse.json(
          { error: "Suggestion not found" },
          { status: 404 },
        );
      }
      return NextResponse.json({ suggestion });
    }

    const suggestion = await updateProofSuggestion(decoded.uid, suggestionId, {
      title: body.title,
      claim: body.claim,
      projectId: body.projectId,
      evidenceUrls: Array.isArray(body.evidenceUrls)
        ? body.evidenceUrls
        : undefined,
      skills: Array.isArray(body.skills) ? body.skills : undefined,
      kind: body.kind && KINDS.includes(body.kind) ? body.kind : undefined,
    });

    if (!suggestion) {
      return NextResponse.json(
        { error: "Suggestion not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ suggestion });
  } catch (err) {
    logger.error("Failed to update project suggestion:", err);
    return NextResponse.json(
      { error: "Could not update project suggestion." },
      { status: 500 },
    );
  }
}
