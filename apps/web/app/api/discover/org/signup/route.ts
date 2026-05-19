import { NextResponse } from "next/server";

import { createDiscoveryOrg } from "@/services/discoveryOrgService";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      type?: unknown;
      contactName?: unknown;
      email?: unknown;
    };

    if (
      typeof body.name !== "string" ||
      typeof body.email !== "string" ||
      typeof body.contactName !== "string"
    ) {
      return NextResponse.json(
        { error: "name, contactName, and email are required" },
        { status: 400 },
      );
    }

    const result = await createDiscoveryOrg({
      name: body.name,
      type: typeof body.type === "string" ? body.type : "other",
      contactName: body.contactName,
      email: body.email,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    logger.error("Error creating discovery org:", err);
    return NextResponse.json(
      { error: "Failed to create organization" },
      { status: 500 },
    );
  }
}
