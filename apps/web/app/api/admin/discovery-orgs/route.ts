import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  createDiscoveryOrg,
  listDiscoveryOrgsForAdmin,
} from "@/services/discoveryOrgAdminService";
import { logger } from "@/utils/logger";

const createSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    type: z.enum([
      "recruiter",
      "accelerator",
      "investor",
      "grant",
      "mentor",
      "other",
    ]),
    domain: z.string().trim().max(253).optional(),
    queryLimit: z.number().int().min(1).max(1_000_000).default(100),
  })
  .strict();

export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    return NextResponse.json({ orgs: await listDiscoveryOrgsForAdmin() });
  } catch (error) {
    logger.error("Failed to list Discovery organizations:", error);
    return NextResponse.json(
      { error: "Could not load Discovery organizations" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!(await verifyAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Check the organization name, type, domain, and query limit" },
        { status: 400 },
      );
    }
    return NextResponse.json(await createDiscoveryOrg(parsed.data), {
      status: 201,
    });
  } catch (error) {
    logger.error("Failed to create Discovery organization:", error);
    return NextResponse.json(
      { error: "Could not create the Discovery organization" },
      { status: 500 },
    );
  }
}
