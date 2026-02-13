import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { NextResponse } from "next/server";

import { db } from "@/services/firebase";

const VALID_TRACKS = ["pre-builder", "active-founder"] as const;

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
}

function isValidTrack(v: unknown): v is Track {
  return (
    typeof v === "string" && (VALID_TRACKS as readonly string[]).includes(v)
  );
}

export async function POST(request: Request) {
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
      track === "pre-builder" &&
      (!whatToBuild || typeof whatToBuild !== "string" || !whatToBuild.trim())
    ) {
      return NextResponse.json(
        { error: "Please tell us what you want to build" },
        { status: 400 },
      );
    }

    if (
      track === "active-founder" &&
      (!startupStatus ||
        typeof startupStatus !== "string" ||
        !startupStatus.trim())
    ) {
      return NextResponse.json(
        { error: "Please tell us about your startup" },
        { status: 400 },
      );
    }

    if (!db) {
      return NextResponse.json(
        { error: "Database unavailable" },
        { status: 503 },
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
      status: "pending" as const,
      createdAt: serverTimestamp(),
    };

    const ref = await addDoc(collection(db, "applications"), doc);

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (err) {
    console.error("Application submission error:", err);
    return NextResponse.json(
      { error: "Failed to submit application" },
      { status: 500 },
    );
  }
}
