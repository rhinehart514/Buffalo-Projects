import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getClassByInviteCode, enrollStudent } from "@/services/classService";

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { inviteCode?: string };

    if (!body.inviteCode?.trim()) {
      return NextResponse.json(
        { error: "inviteCode is required" },
        { status: 400 },
      );
    }

    const cls = await getClassByInviteCode(body.inviteCode.trim());
    if (!cls) {
      return NextResponse.json(
        { error: "Invalid invite code" },
        { status: 404 },
      );
    }

    const enrollment = await enrollStudent(cls.id, decoded.uid);
    return NextResponse.json({
      class: cls,
      enrollment,
    });
  } catch (err) {
    console.error("Error joining class:", err);
    return NextResponse.json(
      { error: "Failed to join class" },
      { status: 500 },
    );
  }
}
