import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import {
  extractArtifactFromFile,
  extractArtifactsFromFile,
  isExtractableMimeType,
  isExtractionConfigured,
} from "@/services/artifactExtractionService";
import { GeminiError } from "@/services/geminiClient";
import { logger } from "@/utils/logger";

/**
 * POST /api/artifacts/extract
 * Body: { data: string (base64, no data: prefix), mimeType: string, filename?: string }
 * Returns a structured ParsedArtifact extracted from the file via Gemini.
 *
 * Public (the join input step runs before account creation), so it is
 * rate-limited per IP and strictly size/type-guarded — it calls a paid LLM.
 */

// 3 MB of raw bytes once base64-decoded (base64 inflates ~33%). Vercel
// rejects request bodies over 4.5 MB before this handler runs, so a larger
// limit here would only produce an opaque platform error.
const MAX_RAW_BYTES = 3 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil(MAX_RAW_BYTES / 3) * 4;

export async function POST(request: Request) {
  if (!isExtractionConfigured()) {
    return NextResponse.json(
      {
        error:
          "File extraction is not available right now. Paste a link or describe your work instead.",
        code: "EXTRACTION_UNAVAILABLE",
      },
      { status: 503 },
    );
  }

  const limited = await enforce("api.extract-public", ipIdentifier(request));
  if (limited) {
    return limited;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const obj = (body ?? {}) as Record<string, unknown>;
  const data = typeof obj["data"] === "string" ? obj["data"] : "";
  const mimeType = typeof obj["mimeType"] === "string" ? obj["mimeType"] : "";
  const filename =
    typeof obj["filename"] === "string" ? obj["filename"] : undefined;
  // The multi-import work step asks for every distinct project as its own
  // candidate; the single-artifact callers (import hub, legacy join) don't set
  // this and keep the original { artifact } response.
  const multi = obj["multi"] === true;

  if (!data) {
    return NextResponse.json(
      { error: "Missing required field: data (base64 string)" },
      { status: 400 },
    );
  }
  if (!isExtractableMimeType(mimeType)) {
    return NextResponse.json(
      {
        error: `Unsupported file type${mimeType ? ` (${mimeType})` : ""}. Upload a PDF, image, or text file.`,
        code: "UNSUPPORTED_TYPE",
      },
      { status: 415 },
    );
  }
  if (data.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      { error: "File is too large. Keep it under 3 MB.", code: "TOO_LARGE" },
      { status: 413 },
    );
  }

  try {
    if (multi) {
      const artifacts = await extractArtifactsFromFile({
        data,
        mimeType,
        filename,
      });
      // Fall back to the single-artifact extraction if the multi pass found
      // nothing structured — better one candidate than zero.
      if (artifacts.length === 0) {
        const artifact = await extractArtifactFromFile({
          data,
          mimeType,
          filename,
        });
        return NextResponse.json({ artifacts: [artifact] });
      }
      return NextResponse.json({ artifacts });
    }
    const artifact = await extractArtifactFromFile({
      data,
      mimeType,
      filename,
    });
    return NextResponse.json({ artifact });
  } catch (err) {
    logger.error("Artifact extraction failed:", err);
    // Upstream rate limit (Gemini RPM) → tell the user to retry, don't imply
    // their file is bad.
    if (err instanceof GeminiError && err.status === 429) {
      return NextResponse.json(
        {
          error:
            "Reading a lot of files right now. Wait a few seconds and try again.",
          code: "RATE_LIMITED",
        },
        { status: 429, headers: { "Retry-After": "10" } },
      );
    }
    return NextResponse.json(
      {
        error:
          "Couldn't read that file. Try another file, paste a link, or describe your work.",
        code: "EXTRACTION_FAILED",
      },
      { status: 502 },
    );
  }
}
