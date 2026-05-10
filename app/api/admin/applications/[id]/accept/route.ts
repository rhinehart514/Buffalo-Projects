import crypto from "crypto";

import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";
import { getEmailConfig, getSiteUrl, isEmailConfigured } from "@/utils/env";

async function sendAcceptanceEmail(
  name: string,
  email: string,
  inviteToken: string,
) {
  if (!isEmailConfigured()) {
    return;
  }
  const config = getEmailConfig();
  if (config.provider !== "resend") {
    return;
  }

  const siteUrl = getSiteUrl();
  const joinUrl = `${siteUrl}/join?token=${inviteToken}`;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${config.fromName} <${config.fromEmail}>`,
        to: [email],
        subject: "You're in — Buffalo Cohort 1",
        html: `
          <div style="font-family: system-ui, sans-serif; color: ${EMAIL.text.primary}; line-height: 1.6;">
            <p>Hey ${name},</p>
            <p><strong>You've been accepted into Buffalo Cohort 1.</strong></p>
            <p>Click the link below to set up your account and get started:</p>
            <p>
              <a href="${joinUrl}" style="display: inline-block; padding: 12px 24px; background: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; border-radius: 6px; text-decoration: none; font-weight: 600;">
                Join Buffalo
              </a>
            </p>
            <p style="font-size: 13px; color: ${EMAIL.text.tertiary}; margin-top: 24px;">
              This link is unique to you. Don't share it.
            </p>
            <p>— The Buffalo Team</p>
          </div>
        `,
      }),
    });
  } catch (_err) {
    // Non-critical
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const appRef = adminDb.collection("applications").doc(id);
  const appDoc = await appRef.get();

  if (!appDoc.exists) {
    return NextResponse.json(
      { error: "Application not found" },
      { status: 404 },
    );
  }

  const appData = appDoc.data()!;
  if (appData["status"] === "accepted") {
    return NextResponse.json(
      { error: "Application already accepted" },
      { status: 400 },
    );
  }

  const inviteToken = crypto.randomBytes(32).toString("hex");

  await appRef.update({
    status: "accepted",
    inviteToken,
    inviteStatus: "sent",
    reviewedAt: new Date(),
    reviewedBy: admin.uid,
  });

  void sendAcceptanceEmail(
    appData["name"] as string,
    appData["email"] as string,
    inviteToken,
  );

  return NextResponse.json({ success: true, inviteToken });
}
