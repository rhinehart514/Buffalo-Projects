import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { deleteProgram, getProgram } from "@/services/programService";
import { logger } from "@/utils/logger";

// ── GET — public detail ─────────────────────────────────────────────

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  try {
    const program = await getProgram(id);
    if (!program) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(
      { program },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=120" } },
    );
  } catch (err) {
    logger.error("Error fetching program:", err);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}

// ── DELETE — owner only ─────────────────────────────────────────────

export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  try {
    const existing = await getProgram(id);
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (existing.postedBy !== decoded.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await deleteProgram(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Error deleting program:", err);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
