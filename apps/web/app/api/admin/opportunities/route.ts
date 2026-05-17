import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  listOpportunities,
  createOpportunity,
} from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const opportunities = await listOpportunities();
    return NextResponse.json({ opportunities });
  } catch (err) {
    logger.error("Error listing opportunities:", err);
    return NextResponse.json(
      { error: "Failed to list opportunities" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      organization?: string;
      type?: string;
      tags?: string[];
      deadline?: string;
      link?: string;
    };

    if (!body.title || !body.organization || !body.type || !body.link) {
      return NextResponse.json(
        { error: "title, organization, type, and link are required" },
        { status: 400 },
      );
    }

    const opportunity = await createOpportunity({
      title: body.title,
      description: body.description ?? "",
      organization: body.organization,
      type: body.type as
        | "internship"
        | "job"
        | "grant"
        | "mentorship"
        | "event"
        | "resource"
        | "collaboration",
      tags: body.tags ?? [],
      deadline: body.deadline,
      link: body.link,
      addedBy: admin.uid,
      active: true,
    });

    return NextResponse.json({ opportunity }, { status: 201 });
  } catch (err) {
    logger.error("Error creating opportunity:", err);
    return NextResponse.json(
      { error: "Failed to create opportunity" },
      { status: 500 },
    );
  }
}
