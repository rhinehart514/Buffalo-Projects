import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import {
  createExternalProjectRef,
  getExternalProjectRefs,
} from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

const createExternalProjectRefSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  sourceUrl: z.string().optional(),
  githubRepoUrl: z.string().optional(),
  ownerEmail: z.string().optional(),
  ownerName: z.string().optional(),
});

function noStoreJson<T>(body: T, status?: number) {
  const init: ResponseInit = {
    headers: { "Cache-Control": "private, no-store" },
  };
  if (status !== undefined) {
    init.status = status;
  }
  return NextResponse.json(body, init);
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const externalProjectRefs = await getExternalProjectRefs(decoded.uid);
    return noStoreJson({ externalProjectRefs });
  } catch (err) {
    logger.error("Failed to load external project refs:", err);
    return noStoreJson(
      { error: "Could not load contributed project contexts." },
      500,
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const bodyResult = createExternalProjectRefSchema.safeParse(parsedBody);
  if (!bodyResult.success) {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const body = bodyResult.data;
  const title = body.title.trim();
  if (!title) {
    return noStoreJson({ error: "title is required" }, 400);
  }

  try {
    const externalProjectRef = await createExternalProjectRef(decoded.uid, {
      title,
      description: body?.description,
      sourceUrl: body?.sourceUrl,
      githubRepoUrl: body?.githubRepoUrl,
      ownerEmail: body?.ownerEmail,
      ownerName: body?.ownerName,
    });
    return noStoreJson({ externalProjectRef }, 201);
  } catch (err) {
    logger.error("Failed to create external project ref:", err);
    return noStoreJson(
      { error: "Could not save contributed project context." },
      500,
    );
  }
}
