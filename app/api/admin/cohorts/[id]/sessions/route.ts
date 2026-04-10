import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  createSession,
  getSessions,
  getSessionsByWeek,
} from "@/services/cohortService";
import type { SessionType } from "@/types/accelerator";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const weekParam = searchParams.get("week");

    const sessions =
      weekParam && !isNaN(Number(weekParam))
        ? await getSessionsByWeek(id, Number(weekParam))
        : await getSessions(id);

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("Error listing sessions:", err);
    return NextResponse.json(
      { error: "Failed to list sessions" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: cohortId } = await params;
    const body = (await request.json()) as {
      week?: number;
      type?: SessionType;
      title?: string;
      description?: string;
      zoomLink?: string;
      scheduledAt?: string;
    };

    if (
      !body.week ||
      !body.type ||
      !body.title ||
      !body.zoomLink ||
      !body.scheduledAt
    ) {
      return NextResponse.json(
        { error: "week, type, title, zoomLink, and scheduledAt are required" },
        { status: 400 },
      );
    }

    const session = await createSession(cohortId, {
      week: body.week,
      type: body.type,
      title: body.title,
      description: body.description,
      zoomLink: body.zoomLink,
      scheduledAt: new Date(body.scheduledAt),
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error("Error creating session:", err);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 },
    );
  }
}
