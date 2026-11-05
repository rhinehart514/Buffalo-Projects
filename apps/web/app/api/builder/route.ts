import { z } from "zod";

import { readJsonBody } from "@/lib/http/body";
import { selectBuilderIdentity } from "@/lib/http/identity";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import {
  builderCreateBodySchema,
  onboardBuilder,
  updateBuilderProfile,
} from "@/services/builderWorkflow";
import { getBuilder, toClientSafeBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await selectBuilderIdentity(request, "session-or-key");
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return jsonResponse({ builder: null });
    }
    return jsonResponse({
      builder: toClientSafeBuilder(builder),
    });
  } catch (err) {
    logger.error("Error fetching builder:", err);
    return jsonResponse({ error: "Failed to fetch builder" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request);
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = builderCreateBodySchema.safeParse(
    await readJsonBody(request).catch(() => null),
  );
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid builder data" }, { status: 400 });
  }
  const result = await onboardBuilder(decoded, parsed.data);
  return jsonResponse(result.body, { status: result.status });
}

export async function PUT(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = z
    .record(z.string(), z.unknown())
    .safeParse(await readJsonBody(request).catch(() => null));
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid builder data" }, { status: 400 });
  }
  const result = await updateBuilderProfile(decoded, parsed.data);
  return jsonResponse(result.body, { status: result.status });
}
