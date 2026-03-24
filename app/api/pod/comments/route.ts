import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder, addComment } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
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

    if (text.length > 2000) {
      return NextResponse.json(
        { error: "Comment too long (max 2000 characters)" },
        { status: 400 },
      );
    }

    // Verify pod membership — builder can only comment on their pod's submissions
    const submissionSnap = await adminDb
      .collection("submissions")
      .doc(submissionId)
      .get();
    if (!submissionSnap.exists) {
      return NextResponse.json(
        { error: "Submission not found" },
        { status: 404 },
      );
    }
    const submissionData = submissionSnap.data() as { podId: string };
    if (submissionData.podId !== builder.podId) {
      return NextResponse.json({ error: "Not in this pod" }, { status: 403 });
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
