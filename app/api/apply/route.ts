import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { getEmailConfig, isEmailConfigured } from "@/utils/env";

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

async function sendConfirmationEmail(name: string, email: string) {
  if (!isEmailConfigured()) {
    return;
  }
  const config = getEmailConfig();
  if (config.provider !== "resend") {
    return;
  }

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
        subject: "We got your application — Buffalo Projects",
        html: `
          <div style="font-family: system-ui, sans-serif; color: #0b0d0f; line-height: 1.6;">
            <p>Hey ${name},</p>
            <p>We received your application to Buffalo Projects. We'll review it and get back to you soon.</p>
            <p>If you're accepted, you'll get an email with a link to set up your account and join your pod.</p>
            <p>— The Buffalo Projects Team</p>
          </div>
        `,
      }),
    });
  } catch {
    // Non-critical
  }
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

    void sendConfirmationEmail(name.trim(), email.trim().toLowerCase());

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (err) {
    console.error("Application submission error:", err);
    return NextResponse.json(
      { error: "Failed to submit application" },
      { status: 500 },
    );
  }
}
