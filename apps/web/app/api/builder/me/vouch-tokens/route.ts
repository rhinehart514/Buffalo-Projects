import { nanoid } from "nanoid";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { resolveEditableProject } from "@/projects/repository";
import { getSiteUrl } from "@/utils/env";
import {
  DEFAULT_VOUCH_EXPIRY_DAYS,
  MAX_OUTSTANDING_VOUCH_TOKENS,
  OUTSTANDING_VOUCH_TOKEN_SCAN,
  vouchTokenRequestSchema,
} from "@/vouches/contracts";
import {
  countOutstandingVouchTokens,
  vouchLinkUrl,
} from "@/vouches/tokenProjection";
import {
  issueVouchToken,
  listOwnerVouchTokens,
  type OwnerVouchToken,
} from "@/vouches/vouchService";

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
  const parsed = vouchTokenRequestSchema.safeParse(raw);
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
    outstanding = countOutstandingVouchTokens(
      await listOwnerVouchTokens(decoded.uid, OUTSTANDING_VOUCH_TOKEN_SCAN),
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

  const expiresInDays = body.expiresInDays ?? DEFAULT_VOUCH_EXPIRY_DAYS;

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

  const url = vouchLinkUrl(getSiteUrl(), token);

  return privateJson({ token, url, expiresAt: expiresAt.toISOString() }, 201);
}
