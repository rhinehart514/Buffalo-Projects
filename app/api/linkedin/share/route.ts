import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { decryptToken } from "@/lib/tokenEncryption";
import { getBuilderWithToken } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

interface ShareBody {
  text: string;
}

interface LinkedInUgcResponse {
  id?: string;
}

/**
 * POST /api/linkedin/share
 * Shares a milestone/post to LinkedIn via the UGC Posts API.
 * Requires the builder to have connected LinkedIn sharing (w_member_social scope).
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: ShareBody;
  try {
    body = (await request.json()) as ShareBody;
  } catch (_err) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (
    !body.text ||
    typeof body.text !== "string" ||
    body.text.trim().length === 0
  ) {
    return NextResponse.json(
      { error: "Post text is required" },
      { status: 400 },
    );
  }

  // ── Get builder with encrypted token ────────────────────────────

  const builder = await getBuilderWithToken(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  // linkedinShareToken is stored as an extra field outside the Builder type
  const builderDoc = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .get();
  const builderData = builderDoc.data() as Record<string, unknown> | undefined;
  const encryptedToken = builderData?.["linkedinShareToken"] as
    | string
    | undefined;

  if (!encryptedToken) {
    return NextResponse.json(
      {
        error:
          "LinkedIn sharing not connected. Connect via /api/linkedin/share/connect first.",
        code: "LINKEDIN_SHARE_NOT_CONNECTED",
      },
      { status: 403 },
    );
  }

  let accessToken: string;
  try {
    accessToken = decryptToken(encryptedToken);
  } catch (err) {
    console.error("Failed to decrypt LinkedIn share token:", err);
    return NextResponse.json(
      {
        error: "LinkedIn share token is invalid. Please reconnect.",
        code: "LINKEDIN_TOKEN_INVALID",
      },
      { status: 403 },
    );
  }

  // ── Get linkedinSub from users collection ─────────────────────────

  const userDoc = await adminDb.collection("users").doc(decoded.uid).get();
  const userData = userDoc.data() as Record<string, unknown> | undefined;
  const linkedinSub = userData?.["linkedinSub"] as string | undefined;

  if (!linkedinSub) {
    return NextResponse.json(
      {
        error:
          "LinkedIn identity not found. Please sign in with LinkedIn first.",
        code: "LINKEDIN_SUB_MISSING",
      },
      { status: 403 },
    );
  }

  // ── Build the UGC Post payload ────────────────────────────────────

  const profileUrl = builder.handle
    ? `https://buffaloprojects.com/b/${builder.handle}`
    : "https://buffaloprojects.com";

  const ugcPayload = {
    author: `urn:li:person:${linkedinSub}`,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: body.text.trim() },
        shareMediaCategory: "ARTICLE" as const,
        media: [
          {
            status: "READY" as const,
            originalUrl: profileUrl,
            title: { text: `${builder.name}'s Project Page` },
            description: {
              text:
                builder.oneLiner ?? "Building something on Buffalo Projects",
            },
          },
        ],
      },
    },
    visibility: {
      "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
    },
  };

  // ── Post to LinkedIn ──────────────────────────────────────────────

  let postId: string | undefined;
  try {
    const linkedinRes = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(ugcPayload),
    });

    if (!linkedinRes.ok) {
      const errText = await linkedinRes.text();
      console.error("LinkedIn share failed:", linkedinRes.status, errText);

      // Token expired — clear it so user knows to reconnect
      if (linkedinRes.status === 401) {
        await adminDb
          .collection("builders")
          .doc(decoded.uid)
          .update({ linkedinShareToken: null });

        return NextResponse.json(
          {
            error: "LinkedIn token expired. Please reconnect sharing.",
            code: "LINKEDIN_TOKEN_EXPIRED",
          },
          { status: 401 },
        );
      }

      return NextResponse.json(
        { error: "Failed to post to LinkedIn" },
        { status: 502 },
      );
    }

    const responseData = (await linkedinRes.json()) as LinkedInUgcResponse;
    postId = responseData.id;
  } catch (err) {
    console.error("LinkedIn API error:", err);
    return NextResponse.json(
      { error: "Failed to reach LinkedIn API" },
      { status: 502 },
    );
  }

  // ── Create a work entry ───────────────────────────────────────────

  const postUrl = postId
    ? `https://www.linkedin.com/feed/update/${postId}`
    : undefined;

  try {
    await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .collection("workEntries")
      .add({
        builderId: decoded.uid,
        source: "linkedin_post",
        linkedinData: { postUrl },
        title: body.text.trim().slice(0, 120),
        visibility: "public",
        dateKey: new Date().toISOString().slice(0, 10),
        occurredAt: new Date(),
        createdAt: new Date(),
      });
  } catch (err) {
    console.error("Failed to create work entry for LinkedIn post:", err);
    // Non-fatal — the post was already published
  }

  return NextResponse.json({ ok: true, postUrl });
}
