import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getPod,
  listBuildersByPod,
} from "@/services/acceleratorService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    if (builder.mode !== "cohort" || !builder.podId) {
      return NextResponse.json(
        { error: "Not in a pod" },
        { status: 404 },
      );
    }

    const [pod, members] = await Promise.all([
      getPod(builder.podId),
      listBuildersByPod(builder.podId),
    ]);

    if (!pod) {
      return NextResponse.json(
        { error: "Pod not found" },
        { status: 404 },
      );
    }

    // Return only the fields the client needs -- no sensitive data
    const safeMembers = members.map((m) => ({
      uid: m.uid,
      name: m.name,
      handle: m.handle,
      avatarUrl: m.avatarUrl ?? null,
      oneLiner: m.oneLiner ?? null,
      tags: m.tags?.slice(0, 5) ?? [],
      track: m.track,
    }));

    return NextResponse.json({ pod, members: safeMembers });
  } catch (err) {
    console.error("Error fetching pod:", err);
    return NextResponse.json(
      { error: "Failed to fetch pod data" },
      { status: 500 },
    );
  }
}
