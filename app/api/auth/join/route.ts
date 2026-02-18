import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { STAGE_ORDER, STAGE_QUESTS } from "@/types/accelerator";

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
    const currentStage = track === "operator" ? "find-lane" : "problem";

    // Create Firebase Auth user
    const userRecord = await adminAuth.createUser({
      email: appData.email,
      password,
      displayName: appData.name,
    });

    // Create builder doc
    const builder = {
      uid: userRecord.uid,
      name: appData.name,
      handle: appData.name.toLowerCase().replace(/\s+/g, "-"),
      email: appData.email,
      track,
      role: "builder" as const,
      podId: appData.podId || "",
      cohort: "spring-2026",
      currentStage,
      projectTitle: appData.whatToBuild || appData.startupStatus || "",
      projectDescription: "",
      profilePublic: false,
      createdAt: new Date(),
      lastActiveAt: new Date(),
    };

    await adminDb.collection("builders").doc(userRecord.uid).set(builder);

    // Initialize stage progression
    const batch = adminDb.batch();
    const startIdx = STAGE_ORDER.indexOf(currentStage);
    for (let i = 0; i < STAGE_ORDER.length; i++) {
      const stage = STAGE_ORDER[i] as (typeof STAGE_ORDER)[number];
      const stageRef = adminDb
        .collection("stageProgress")
        .doc(`${userRecord.uid}_${stage}`);

      const quests = STAGE_QUESTS[stage].map((q) => ({
        ...q,
        completed: false,
      }));

      batch.set(stageRef, {
        id: `${userRecord.uid}_${stage}`,
        builderId: userRecord.uid,
        stage,
        status:
          i < startIdx ? "complete" : i === startIdx ? "active" : "locked",
        quests,
        ...(i <= startIdx ? { startedAt: new Date() } : {}),
        ...(i < startIdx ? { completedAt: new Date() } : {}),
      });
    }
    await batch.commit();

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
