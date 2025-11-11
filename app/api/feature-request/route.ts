/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */

import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { NextResponse } from "next/server";

import { db } from "@/services/firebase";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      userId,
      userEmail,
      workspaceId,
      workspaceName,
      category,
      request: requestText,
    } = body;

    // Validate required fields
    if (!category || !requestText?.trim()) {
      return NextResponse.json(
        { error: "Category and request text are required" },
        { status: 400 },
      );
    }

    // Store in Firestore
    if (db) {
      const featureRequestsRef = collection(db, "feature-requests");
      await addDoc(featureRequestsRef, {
        userId: userId || "anonymous",
        userEmail: userEmail || null,
        workspaceId: workspaceId || null,
        workspaceName: workspaceName || null,
        category,
        request: requestText.trim(),
        status: "new", // new, reviewing, planned, implemented, declined
        createdAt: serverTimestamp(),
        votes: 0,
        comments: [],
      });
    }

    // Optional: Send notification to team (Slack webhook, email, etc.)
    // await notifyTeam({ category, request: requestText, userEmail });

    return NextResponse.json({
      success: true,
      message: "Feature request submitted successfully",
    });
  } catch (error) {
    console.error("Feature request API error:", error);
    return NextResponse.json(
      { error: "Failed to submit feature request" },
      { status: 500 },
    );
  }
}
