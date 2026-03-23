import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder, createBuilder } from "@/services/acceleratorService";
import type { Track } from "@/types/accelerator";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      // Check for accepted application to pre-fill onboarding
      const url = new URL(request.url);
      if (url.searchParams.get("check_application") === "1") {
        const { adminDb } = await import("@/services/firebaseAdmin");
        const appSnap = await adminDb
          .collection("applications")
          .where("email", "==", decoded.email)
          .where("status", "==", "accepted")
          .limit(1)
          .get();
        if (!appSnap.empty) {
          const appData = appSnap.docs[0]!.data() as {
            name?: string;
            track?: string;
            whatToBuild?: string;
          };
          return NextResponse.json({
            builder: null,
            application: {
              name: appData.name ?? "",
              track: appData.track ?? "builder",
              whatToBuild: appData.whatToBuild ?? "",
            },
          });
        }
      }
      return NextResponse.json({ builder: null });
    }
    return NextResponse.json({ builder });
  } catch (err) {
    console.error("Error fetching builder:", err);
    return NextResponse.json(
      { error: "Failed to fetch builder" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Don't create if already exists
    const existing = await getBuilder(decoded.uid);
    if (existing) {
      return NextResponse.json({ builder: existing });
    }

    const body = (await request.json()) as {
      name?: string;
      projectTitle?: string;
      projectDescription?: string;
      track?: string;
      mode?: string;
      podId?: string;
      cohort?: string;
      tags?: string[];
      seekingTypes?: string[];
    };

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }

    const MAX_LEN = 500;
    if (
      (body.projectTitle && body.projectTitle.length > MAX_LEN) ||
      (body.projectDescription && body.projectDescription.length > 2000)
    ) {
      return NextResponse.json({ error: "Field too long" }, { status: 400 });
    }

    const track: Track = body.track === "operator" ? "operator" : "builder";
    const mode = body.mode === "cohort" || body.podId ? "cohort" : "solo";

    const builder = await createBuilder({
      uid: decoded.uid,
      name: body.name.trim(),
      email: decoded.email ?? "",
      track,
      mode,
      ...(body.podId ? { podId: body.podId } : {}),
      ...(body.cohort ? { cohort: body.cohort } : {}),
      tags: (body.tags ?? [])
        .slice(0, 10)
        .map((t: string) => t.trim().toLowerCase()),
      seekingTypes: (body.seekingTypes ?? []).slice(0, 7),
      projectTitle: body.projectTitle?.trim() ?? "",
      projectDescription: body.projectDescription?.trim() ?? "",
    });

    return NextResponse.json({ builder }, { status: 201 });
  } catch (err) {
    console.error("Error creating builder:", err);
    return NextResponse.json(
      { error: "Failed to create builder profile" },
      { status: 500 },
    );
  }
}
