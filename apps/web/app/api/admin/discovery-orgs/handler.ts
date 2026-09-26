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

interface Dependencies {
  isAdmin: (request: Request) => Promise<boolean>;
  create: typeof createDiscoveryOrg;
  list: typeof listDiscoveryOrgsForAdmin;
}

export function createDiscoveryOrgHandlers({
  isAdmin = async (request) => Boolean(await verifyAdmin(request)),
  create = createDiscoveryOrg,
  list = listDiscoveryOrgsForAdmin,
}: Partial<Dependencies> = {}) {
  async function GET(request: Request) {
    if (!(await isAdmin(request))) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: request.headers.has("Authorization") ? 403 : 401 },
      );
    }
    try {
      return NextResponse.json({ orgs: await list() });
    } catch (error) {
      logger.error("Failed to list Discovery organizations:", error);
      return NextResponse.json(
        { error: "Could not load Discovery organizations" },
        { status: 500 },
      );
    }
  }

  async function POST(request: Request) {
    if (!(await isAdmin(request))) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: request.headers.has("Authorization") ? 403 : 401 },
      );
    }
    try {
      const parsed = createSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Check the organization name, type, domain, and query limit",
          },
          { status: 400 },
        );
      }
      return NextResponse.json(await create(parsed.data), {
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

  return { GET, POST };
}
