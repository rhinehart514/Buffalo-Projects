import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

interface JoinBody {
  token: string;
  password: string;
}

interface ApplicationData {
  email: string;
  name: string;
  track: string;
  podId?: string;
  whatToBuild?: string;
  startupStatus?: string;
  inviteStatus?: string;
}

function normalizeTrack(track: string): "builder" | "operator" {
  if (track === "active-founder") {
    return "operator";
  }
  if (track === "pre-builder") {
    return "builder";
  }
  return track === "operator" ? "operator" : "builder";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token required" }, { status: 400 });
  }

  const snapshot = await adminDb
    .collection("applications")
    .where("inviteToken", "==", token)
    .limit(1)
    .get();

  if (snapshot.empty) {
    return NextResponse.json({ error: "Invalid token" }, { status: 404 });
  }

  const appDoc = snapshot.docs[0]!;
  const appData = appDoc.data() as ApplicationData;

  if (appData.inviteStatus === "claimed") {
    return NextResponse.json({ error: "Token already used" }, { status: 400 });
  }

  return NextResponse.json({
    valid: true,
    email: appData.email,
    name: appData.name,
  });
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<JoinBody>;
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json(
        { error: "Token and password are required" },
        { status: 400 },
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }

    const snapshot = await adminDb
      .collection("applications")
      .where("inviteToken", "==", token)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return NextResponse.json({ error: "Invalid token" }, { status: 404 });
    }

    const appDoc = snapshot.docs[0]!;
    const appData = appDoc.data() as ApplicationData;

    if (appData.inviteStatus === "claimed") {
      return NextResponse.json(
        { error: "Token already used" },
        { status: 400 },
      );
    }

    const track = normalizeTrack(appData.track);

    // Create Firebase Auth user
    const userRecord = await adminAuth.createUser({
      email: appData.email,
      password,
      displayName: appData.name,
    });

    // Generate workspace code (BUF-XXXX pattern)
    const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    let workspaceCode = "BUF-";
    for (let i = 0; i < 4; i++) {
      workspaceCode += chars.charAt(
        Math.floor(Math.random() * chars.length),
      );
    }

    const projectTitle =
      appData.whatToBuild || appData.startupStatus || "";
    const handle = appData.name.toLowerCase().replace(/\s+/g, "-");

    // Create builder doc — simple 5-week model, no stage progression
    await adminDb
      .collection("builders")
      .doc(userRecord.uid)
      .set({
        uid: userRecord.uid,
        name: appData.name,
        handle,
        email: appData.email,
        track,
        role: "builder",
        podId: appData.podId || "",
        cohort: "spring-2026",
        currentWeek: 1,
        tags:
          track === "builder"
            ? ["startup"]
            : ["operations", "automation"],
        workspaceCode,
        projectTitle,
        projectDescription: "",
        profilePublic: false,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });

    // Auto-create workspace so builder never sees an empty state
    await adminDb
      .collection("workspaces")
      .doc(workspaceCode)
      .set({
        code: workspaceCode,
        projectName: projectTitle || "My Project",
        description: projectTitle,
        projectDescription: projectTitle,
        oneLiner: "",
        slug: handle,
        creator: appData.name,
        userId: userRecord.uid,
        tags:
          track === "builder"
            ? ["startup"]
            : ["operations", "automation"],
        stage: "idea",
        category: track === "builder" ? "startup" : "other",
        isPublic: false,
        visibility: "private",
        bmcData: {
          keyPartners: { items: [] },
          keyActivities: { items: [] },
          keyResources: { items: [] },
          valuePropositions: { items: [] },
          customerRelationships: { items: [] },
          channels: { items: [] },
          customerSegments: { items: [] },
          costStructure: { items: [] },
          revenueStreams: { items: [] },
        },
        journal: [],
        versions: [],
        pivots: [],
        chatMessages: [],
        documents: [],
        contextNotes: [],
        gives: [],
        asks: [],
        assets: [],
        embeds: [],
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString(),
      });

    // Mark invite as claimed
    await appDoc.ref.update({ inviteStatus: "claimed" });

    // Create custom token for auto-login
    const customToken = await adminAuth.createCustomToken(userRecord.uid);

    return NextResponse.json({ customToken, uid: userRecord.uid });
  } catch (err) {
    console.error("Join error:", err);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 },
    );
  }
}
