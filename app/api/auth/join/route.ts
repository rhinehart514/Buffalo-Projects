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
  createdAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
  submittedAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
}

const INVITE_EXPIRY_DAYS = 7;

function isInviteExpired(appData: ApplicationData): boolean {
  const raw = appData.createdAt ?? appData.submittedAt;
  if (!raw) {
    return false; // No timestamp — allow through
  }

  let createdDate: Date;
  if (raw instanceof Date) {
    createdDate = raw;
  } else if (typeof raw === "string") {
    createdDate = new Date(raw);
  } else if (typeof raw === "object" && typeof raw._seconds === "number") {
    createdDate = new Date(raw._seconds * 1000);
  } else if (typeof raw === "object" && typeof raw.toDate === "function") {
    createdDate = raw.toDate();
  } else {
    return false; // Unknown format — allow through
  }

  if (isNaN(createdDate.getTime())) {
    return false;
  }

  const expiryMs = INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() > createdDate.getTime() + expiryMs;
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
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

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

  if (isInviteExpired(appData)) {
    return NextResponse.json({ error: "Invite has expired" }, { status: 400 });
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
    if (!/[A-Z]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain an uppercase letter" },
        { status: 400 },
      );
    }
    if (!/[a-z]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain a lowercase letter" },
        { status: 400 },
      );
    }
    if (!/[0-9]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain a number" },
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

    if (isInviteExpired(appData)) {
      return NextResponse.json(
        { error: "Invite has expired" },
        { status: 400 },
      );
    }

    const track = normalizeTrack(appData.track);

    // normalize email to prevent case-sensitive duplicates
    const normalizedEmail = appData.email.trim().toLowerCase();
    const userRecord = await adminAuth.createUser({
      email: normalizedEmail,
      password,
      displayName: appData.name,
    });

    const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    let workspaceCode = "BUF-";
    for (let i = 0; i < 4; i++) {
      workspaceCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const projectTitle = appData.whatToBuild || appData.startupStatus || "";

    let handle = appData.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const handleSnap = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(1)
      .get();
    if (!handleSnap.empty) {
      handle = `${handle}-${Date.now().toString(36).slice(-4)}`;
    }

    try {
      const batch = adminDb.batch();

      batch.set(adminDb.collection("builders").doc(userRecord.uid), {
        uid: userRecord.uid,
        name: appData.name,
        handle,
        email: normalizedEmail,
        track,
        role: "builder",
        podId: appData.podId || "",
        cohort: "spring-2026",
        currentWeek: 1,
        status: "active",
        tags: track === "builder" ? ["startup"] : ["operations", "automation"],
        workspaceCode,
        projectTitle,
        projectDescription: "",
        profilePublic: false,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });

      batch.set(adminDb.collection("workspaces").doc(workspaceCode), {
        code: workspaceCode,
        projectName: projectTitle || "My Project",
        description: projectTitle,
        projectDescription: projectTitle,
        oneLiner: "",
        slug: handle,
        creator: appData.name,
        userId: userRecord.uid,
        tags: track === "builder" ? ["startup"] : ["operations", "automation"],
        stage: "idea",
        category: track === "builder" ? "startup" : "other",
        isPublic: false,
        visibility: "private",
        bmcData:
          track === "builder"
            ? {
                keyPartners: { items: [] },
                keyActivities: { items: [] },
                keyResources: { items: [] },
                valuePropositions: { items: [] },
                customerRelationships: { items: [] },
                channels: { items: [] },
                customerSegments: { items: [] },
                costStructure: { items: [] },
                revenueStreams: { items: [] },
              }
            : {
                // Impact Canvas — 6 blocks for operator track
                currentState: { items: [] },
                rootCauses: { items: [] },
                stakeholders: { items: [] },
                desiredState: { items: [] },
                yourSolution: { items: [] },
                impactMetrics: { items: [] },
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

      batch.update(appDoc.ref, { inviteStatus: "claimed" });

      await batch.commit();
    } catch (batchErr) {
      // Batch failed — clean up the auth user to allow retry
      await adminAuth.deleteUser(userRecord.uid).catch(() => {
        /* cleanup best-effort */
      });
      throw batchErr;
    }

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
