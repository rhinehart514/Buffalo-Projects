import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import {
  getExternalProjectRef,
  updateExternalProjectRef,
} from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

const updateExternalProjectRefSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  sourceUrl: z.string().optional(),
  githubRepoUrl: z.string().optional(),
  ownerEmail: z.string().optional(),
  ownerName: z.string().optional(),
  ownershipStatus: z.enum([
    "unclaimed",
    "owner_requested",
    "owner_email_verified",
    "owner_claimed_project",
    "declined",
    "expired",
  ]).optional(),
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

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const { id } = await params;
    const externalProjectRef = await getExternalProjectRef(decoded.uid, id);
    if (!externalProjectRef) {
      return noStoreJson({ error: "Not found" }, 404);
    }
    return noStoreJson({ externalProjectRef });
  } catch (err) {
    logger.error("Failed to load external project ref:", err);
    return noStoreJson(
      { error: "Could not load contributed project context." },
      500,
    );
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  const { id } = await params;
  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const bodyResult = updateExternalProjectRefSchema.safeParse(parsedBody);
  if (!bodyResult.success) {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const body = bodyResult.data;

  try {
    await updateExternalProjectRef(decoded.uid, id, body);
    const externalProjectRef = await getExternalProjectRef(decoded.uid, id);
    return noStoreJson({ externalProjectRef });
  } catch (err) {
    logger.error("Failed to update external project ref:", err);
    return noStoreJson(
      { error: "Could not update contributed project context." },
      500,
    );
  }
}
