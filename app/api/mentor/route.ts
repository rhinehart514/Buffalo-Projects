import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

interface MentorBody {
  name: string;
  email: string;
  linkedin?: string;
  expertise?: string;
  sessionTypes?: string[];
  notes?: string;
}

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: "rhinehart514@gmail.com",
    pass: "REDACTED_SMTP_PASSWORD",
  },
});

async function sendConfirmationEmail(
  name: string,
  email: string,
  contributions: string[],
): Promise<void> {
  const contributionList = contributions.length
    ? contributions.join(", ")
    : "not specified yet";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#000;padding:48px 24px;">
    <tr><td>
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
        <tr><td style="padding-bottom:8px;">
          <span style="font-family:monospace;font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:rgba(96,165,250,0.7);">Buffalo Projects</span>
        </td></tr>
        <tr><td style="padding-bottom:32px;border-bottom:1px solid rgba(255,255,255,0.06);">
          <h1 style="margin:0;font-size:32px;font-weight:700;letter-spacing:-0.5px;color:#fff;">
            Appreciate it, ${name}.
          </h1>
        </td></tr>
        <tr><td style="padding-top:32px;padding-bottom:32px;">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.6);">
            We got your interest: <strong style="color:#fff;">${contributionList}</strong>. We'll reach out to figure out the best way to plug you in.
          </p>
        </td></tr>
        <tr><td style="border-top:1px solid rgba(255,255,255,0.06);padding-top:32px;">
          <p style="margin:0;font-size:14px;color:rgba(255,255,255,0.3);">— Jacob, Buffalo Projects</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
  `.trim();

  await transporter.sendMail({
    from: '"Buffalo Projects" <rhinehart514@gmail.com>',
    to: email,
    subject: "You're in — Buffalo Projects",
    html,
  });
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<MentorBody>;
    const { name, email, linkedin, expertise, sessionTypes, notes } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 },
      );
    }

    const contributionTypes = Array.isArray(sessionTypes)
      ? sessionTypes.filter((s): s is string => typeof s === "string")
      : [];

    const doc = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      linkedin: typeof linkedin === "string" ? linkedin.trim() : "",
      expertise: typeof expertise === "string" ? expertise.trim() : "",
      contributionTypes,
      notes: typeof notes === "string" ? notes.trim() : "",
      status: "pending" as const,
      createdAt: FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection("mentors").add(doc);

    sendConfirmationEmail(
      name.trim(),
      email.trim().toLowerCase(),
      contributionTypes,
    ).catch((err) => {
      console.error("Mentor confirmation email failed:", err);
    });

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (err) {
    console.error("Mentor signup error:", err);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
