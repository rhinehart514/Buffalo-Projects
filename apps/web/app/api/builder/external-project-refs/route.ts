import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  createExternalProjectRef,
  getExternalProjectRefs,
} from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const externalProjectRefs = await getExternalProjectRefs(decoded.uid);
    return NextResponse.json({ externalProjectRefs });
  } catch (err) {
    logger.error("Failed to load external project refs:", err);
    return NextResponse.json(
      { error: "Could not load contributed project contexts." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    description?: string;
    sourceUrl?: string;
    githubRepoUrl?: string;
    ownerEmail?: string;
    ownerName?: string;
  } | null;
  const title = body?.title?.trim();
  if (!title) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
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
    return NextResponse.json({ externalProjectRef }, { status: 201 });
  } catch (err) {
    logger.error("Failed to create external project ref:", err);
    return NextResponse.json(
      { error: "Could not save contributed project context." },
      { status: 500 },
    );
  }
}
