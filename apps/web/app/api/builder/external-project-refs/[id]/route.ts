import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getExternalProjectRef,
  updateExternalProjectRef,
} from "@/services/contributionAttributionService";
import type { ExternalProjectRef } from "@/types/domain";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const externalProjectRef = await getExternalProjectRef(decoded.uid, id);
  if (!externalProjectRef) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ externalProjectRef });
}

export async function PATCH(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Partial<
    Pick<
      ExternalProjectRef,
      | "title"
      | "description"
      | "sourceUrl"
      | "githubRepoUrl"
      | "ownerEmail"
      | "ownerName"
      | "ownershipStatus"
    >
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    await updateExternalProjectRef(decoded.uid, id, body);
    const externalProjectRef = await getExternalProjectRef(decoded.uid, id);
    return NextResponse.json({ externalProjectRef });
  } catch (err) {
    logger.error("Failed to update external project ref:", err);
    return NextResponse.json(
      { error: "Could not update contributed project context." },
      { status: 500 },
    );
  }
}
