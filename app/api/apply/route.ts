import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { transporter, SMTP_FROM } from "@/services/emailTransport";
import { adminDb } from "@/services/firebaseAdmin";

const VALID_TRACKS = ["builder", "operator"] as const;

type Track = (typeof VALID_TRACKS)[number];

interface DiagnosticAnswers {
  hasIdea: boolean | null;
  talkedToUsers: boolean | null;
  hasProduct: boolean | null;
  hasRealUsers: boolean | null;
}

interface ApplicationBody {
  name: string;
  email: string;
  school?: string;
  track: Track;
  diagnostics?: DiagnosticAnswers;
  whatToBuild?: string;
  startupStatus?: string;
  whyBuffaloProjects?: string;
  heardAbout?: string;
  preferredDays?: string[];
}

function isValidTrack(v: unknown): v is Track {
  return (
    typeof v === "string" && (VALID_TRACKS as readonly string[]).includes(v)
  );
}

async function sendConfirmationEmail(
  name: string,
  email: string,
  track: Track,
): Promise<void> {
  const trackLabel = track === "builder" ? "Builder" : "Operator";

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
            Got it, ${name}.
          </h1>
        </td></tr>
        <tr><td style="padding-top:32px;padding-bottom:32px;">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.6);">
            Your application for the <strong style="color:#fff;">${trackLabel} Track</strong> is in. Pods get assigned the week of March 17 — you'll hear from us before kickoff on March 22.
          </p>
          <p style="margin:0;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.6);">
            In the meantime, check out the curriculum if you haven't:
          </p>
        </td></tr>
        <tr><td style="padding-bottom:40px;">
          <a href="https://buffaloprojects.com/curriculum/${track}" style="display:inline-block;background:#3b82f6;color:#fff;text-decoration:none;padding:12px 24px;border-radius:100px;font-size:14px;font-weight:500;">
            See the ${trackLabel} Track →
          </a>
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
    from: SMTP_FROM,
    to: email,
    subject: "Got your application — Buffalo Projects",
    html,
  });
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<ApplicationBody>;

    const {
      name,
      email,
      track,
      diagnostics,
      whatToBuild,
      school,
      startupStatus,
      whyBuffaloProjects,
      heardAbout,
      preferredDays,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 },
      );
    }
    if (!isValidTrack(track)) {
      return NextResponse.json({ error: "Track is required" }, { status: 400 });
    }

    if (
      track === "builder" &&
      (!whatToBuild || typeof whatToBuild !== "string" || !whatToBuild.trim())
    ) {
      return NextResponse.json(
        { error: "Please tell us what you want to build" },
        { status: 400 },
      );
    }

    if (
      track === "operator" &&
      (!startupStatus ||
        typeof startupStatus !== "string" ||
        !startupStatus.trim())
    ) {
      return NextResponse.json(
        { error: "Please tell us about your interests" },
        { status: 400 },
      );
    }

    if (
      !whyBuffaloProjects ||
      typeof whyBuffaloProjects !== "string" ||
      !whyBuffaloProjects.trim()
    ) {
      return NextResponse.json(
        { error: "Please tell us why you want to join" },
        { status: 400 },
      );
    }

    if (!Array.isArray(preferredDays) || preferredDays.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one preferred day" },
        { status: 400 },
      );
    }

    const doc = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      school: typeof school === "string" ? school.trim() : "",
      track,
      diagnostics: diagnostics ?? {
        hasIdea: null,
        talkedToUsers: null,
        hasProduct: null,
        hasRealUsers: null,
      },
      whatToBuild: typeof whatToBuild === "string" ? whatToBuild.trim() : "",
      startupStatus:
        typeof startupStatus === "string" ? startupStatus.trim() : "",
      whyBuffaloProjects:
        typeof whyBuffaloProjects === "string" ? whyBuffaloProjects.trim() : "",
      heardAbout: typeof heardAbout === "string" ? heardAbout.trim() : "",
      preferredDays: Array.isArray(preferredDays)
        ? preferredDays.filter((d): d is string => typeof d === "string")
        : [],
      status: "pending" as const,
      createdAt: FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection("applications").add(doc);

    sendConfirmationEmail(name.trim(), email.trim().toLowerCase(), track).catch(
      (err) => {
        console.error("Application confirmation email failed:", err);
      },
    );

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (err) {
    console.error("Application submission error:", err);
    return NextResponse.json(
      { error: "Failed to submit application" },
      { status: 500 },
    );
  }
}
