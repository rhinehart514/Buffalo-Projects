import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

const VALID_INTERESTS = ["participant", "mentor"] as const;

type Interest = (typeof VALID_INTERESTS)[number];

interface InfoSessionBody {
  name: string;
  email: string;
  interest: Interest;
  thoughts?: string;
}

function isValidInterest(value: unknown): value is Interest {
  return (
    typeof value === "string" &&
    (VALID_INTERESTS as readonly string[]).includes(value)
  );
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
  interest: Interest,
): Promise<void> {
  const interestLabel = interest === "mentor" ? "mentoring" : "participating";

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin:0;padding:0;background:#000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#000;padding:48px 24px;">
    <tr>
      <td>
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
          <tr>
            <td style="padding-bottom:8px;">
              <span style="font-family:monospace;font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:rgba(96,165,250,0.7);">Buffalo Projects</span>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:32px;border-bottom:1px solid rgba(255,255,255,0.06);">
              <h1 style="margin:0;font-size:32px;font-weight:700;letter-spacing:-0.5px;color:#fff;">
                Hey ${name}, you're on the list.
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding-top:32px;padding-bottom:32px;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.6);">
                We saved your interest as <strong style="color:#fff;">${interestLabel}</strong>. Sessions are March 4 and March 11 — we'll send you the details to join.
              </p>
              <p style="margin:0;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.6);">
                In the meantime, take a look at what we're building toward:
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:40px;">
              <a href="https://buffaloprojects.com/curriculum" style="display:inline-block;background:#3b82f6;color:#fff;text-decoration:none;padding:12px 24px;border-radius:100px;font-size:14px;font-weight:500;">
                Read the curriculum →
              </a>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid rgba(255,255,255,0.06);padding-top:32px;">
              <p style="margin:0;font-size:14px;color:rgba(255,255,255,0.3);">
                — Jacob, Buffalo Projects
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  await transporter.sendMail({
    from: '"Buffalo Projects" <rhinehart514@gmail.com>',
    to: email,
    subject: "You're on the list — Buffalo Projects Info Session",
    html,
  });
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<InfoSessionBody>;
    const { name, email, interest, thoughts } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 },
      );
    }

    if (!isValidInterest(interest)) {
      return NextResponse.json(
        { error: "Interest must be mentor or participant" },
        { status: 400 },
      );
    }

    const doc = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      interest,
      status: "new" as const,
      thoughts:
        typeof thoughts === "string" && thoughts.trim().length > 0
          ? thoughts.trim().slice(0, 2000)
          : null,
      createdAt: FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection("infoSessionSignups").add(doc);

    // Non-blocking email — don't fail the response if email fails
    sendConfirmationEmail(
      name.trim(),
      email.trim().toLowerCase(),
      interest,
    ).catch((err) => {
      console.error("Confirmation email failed:", err);
    });

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (error) {
    console.error("Info session signup error:", error);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
