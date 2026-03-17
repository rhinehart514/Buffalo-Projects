import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder, addComment } from "@/services/acceleratorService";

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder not found" },
        { status: 404 },
      );
    }

    const { submissionId, text } = (await request.json()) as {
      submissionId?: string;
      text?: string;
    };

    if (!submissionId || !text?.trim()) {
      return NextResponse.json(
        { error: "submissionId and text are required" },
        { status: 400 },
      );
    }

    await addComment(submissionId, {
      authorId: builder.uid,
      authorName: builder.name,
      text: text.trim(),
      createdAt: new Date(),
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error("Error adding comment:", err);
    return NextResponse.json(
      { error: "Failed to add comment" },
      { status: 500 },
    );
  }
}
