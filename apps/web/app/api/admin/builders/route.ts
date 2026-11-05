import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { listBuilders } from "@/services/domainService";
import type { Builder } from "@/domain/builderContract";
import { logger } from "@/utils/logger";

/** The admin browser receives account operations data, never stored secrets. */
function toAdminBuilder(builder: Builder) {
  return {
    uid: builder.uid,
    name: builder.name,
    handle: builder.handle,
    email: builder.email,
    track: builder.track,
    role: builder.role,
    mode: builder.mode,
    status: builder.status,
    tags: builder.tags,
    oneLiner: builder.oneLiner,
    privacy: builder.privacy,
    showInDirectory: builder.showInDirectory,
    logVisible: builder.logVisible,
    openTo: builder.openTo,
    createdAt: builder.createdAt,
    lastActiveAt: builder.lastActiveAt,
  };
}

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builders = await listBuilders();
    return NextResponse.json(builders.map(toAdminBuilder));
  } catch (err) {
    logger.error("Error listing builders:", err);
    return NextResponse.json(
      { error: "Failed to list builders" },
      { status: 500 },
    );
  }
}
