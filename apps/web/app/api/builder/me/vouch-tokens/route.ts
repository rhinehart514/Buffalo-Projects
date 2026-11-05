import { nanoid } from "nanoid";
import { z } from "zod";

import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { selectBuilderIdentity } from "@/lib/http/identity";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { resolveEditableProject } from "@/projects/repository";
import {
  issueVouchToken,
  listOwnerVouchTokens,
  type OwnerVouchToken,
} from "@/services/vouchService";
import { getSiteUrl } from "@/utils/env";

const DEFAULT_EXPIRY_DAYS = 30;
const MAX_EXPIRY_DAYS = 90;
/** Unredeemed, unrevoked, unexpired links one Builder may hold at once. */
const MAX_OUTSTANDING_VOUCH_TOKENS = 50;
/** Newest tokens inspected for the outstanding count. */
const OUTSTANDING_SCAN = 100;

function countOutstanding(
  tokens: readonly OwnerVouchToken[],
  now = Date.now(),
): number {
  return tokens.filter(
    (token) =>
      !token.redeemed &&
      !token.revoked &&
      (token.expiresAt === null || Date.parse(token.expiresAt) > now),
  ).length;
}
const VouchTokenRequest = z
  .object({
    note: z.string().trim().max(200).optional(),
    projectId: z.string().trim().min(1).optional(),
    expiresInDays: z.number().int().min(1).max(MAX_EXPIRY_DAYS).optional(),
  })
  .strict();

type VouchTokenResponse =
  | { error: string }
  | { tokens: readonly OwnerVouchToken[] }
  | { token: string; url: string; expiresAt: string };

function privateJson(body: VouchTokenResponse, status = 200) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

export async function GET(request: Request) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  try {
    return privateJson({ tokens: await listOwnerVouchTokens(decoded.uid) });
  } catch {
    return privateJson({ error: "Failed to load vouch tokens" }, 500);
  }
}

export async function POST(request: Request) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const raw = await readJsonBody(request).catch(() => null);
  const parsed = VouchTokenRequest.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid vouch token request" }, 400);
  }
  const body = parsed.data;

  const limited = await enforce("api.vouch-issue", decoded.uid);
  if (limited) {
    return limited;
  }
  let outstanding: number;
  try {
    outstanding = countOutstanding(
      await listOwnerVouchTokens(decoded.uid, OUTSTANDING_SCAN),
    );
  } catch {
    return privateJson({ error: "Failed to load vouch tokens" }, 500);
  }
  if (outstanding >= MAX_OUTSTANDING_VOUCH_TOKENS) {
    return privateJson(
      {
        error: `You have ${MAX_OUTSTANDING_VOUCH_TOKENS} open vouch links. Revoke some, or wait for them to be used or expire, before creating more.`,
      },
      429,
    );
  }

  let project: { id: string; storageOwnerId: string } | undefined;
  if (body.projectId) {
    let resolved;
    try {
      resolved = await resolveEditableProject(body.projectId, decoded.uid);
    } catch {
      return privateJson({ error: "Failed to load project" }, 500);
    }
    if (!resolved) {
      return privateJson({ error: "Project not found" }, 404);
    }
    // The vouch remains attached to the requesting Builder. Resolve through
    // the Project boundary only to prove equal-owner authority and use the
    // canonical document identity; never substitute the storage owner as the
    // vouch recipient or expose that internal path in the response.
    project = {
      id: resolved.project.id,
      storageOwnerId: resolved.storageOwnerId,
    };
  }

  const expiresInDays = body.expiresInDays ?? DEFAULT_EXPIRY_DAYS;

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresInDays);

  const token = nanoid(21);
  try {
    const issued = await issueVouchToken({
      builderId: decoded.uid,
      token,
      expiresAt,
      ...(project ? { project } : {}),
      ...(body.note ? { note: body.note } : {}),
    });
    if (!issued) {
      return body.projectId
        ? privateJson({ error: "Project not found" }, 404)
        : privateJson({ error: "Vouch request unavailable" }, 409);
    }
  } catch {
    return privateJson({ error: "Failed to create vouch token" }, 500);
  }

  const url = `${getSiteUrl()}/vouch/${token}`;

  return privateJson({ token, url, expiresAt: expiresAt.toISOString() }, 201);
}
