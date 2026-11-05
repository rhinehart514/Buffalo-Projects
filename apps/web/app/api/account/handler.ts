import type { NextResponse } from "next/server";
import { z } from "zod";

import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import {
  hasRecentAuth,
  RECENT_AUTH_REQUIRED_CODE,
} from "@/lib/http/recentAuth";
import { jsonResponse } from "@/lib/http/response";
import {
  getNetworkAccountDeletionIntent,
  NetworkIdentityDeletionError,
  NetworkIdentityDeletionOwnershipError,
} from "@/publicData/networkIdentityDeletion";
import { AccountDeletionOwnershipError } from "@/services/accountDeletionService";
import { performAccountDeletion } from "@/services/accountDeletionWorkflow";
import { logger } from "@/utils/logger";

export const ACCOUNT_DELETION_CONFIRMATION = "DELETE MY ACCOUNT" as const;

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Response serialization is the final JSON boundary for validated route data.
function privateJson(body: unknown, status = 200): NextResponse {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

async function confirmationFromRequest(
  request: Request,
): Promise<string | null> {
  const header = request.headers.get("X-Confirm-Delete")?.trim();
  if (header) {
    return header;
  }
  try {
    const parsed = z
      .object({ confirmation: z.string() })
      .safeParse(await readJsonBody(request));
    return parsed.success ? parsed.data.confirmation.trim() : null;
  } catch {
    return null;
  }
}

export async function getAccount(request: Request): Promise<Response> {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  try {
    const deletion = await getNetworkAccountDeletionIntent(subject.uid);
    return privateJson({
      account: {
        email: subject.email,
        emailVerified: subject.emailVerified,
        deletionPending: deletion !== null,
      },
    });
  } catch (error) {
    logger.error("Account status read failed", { error });
    return privateJson({ error: "Could not load account" }, 500);
  }
}

/**
 * Delete a Firebase account after removing its network identity. The durable
 * marker and every child mutation are retry-safe; shared Organizations,
 * Spaces, Cohorts, and Projects are never deleted by this operation.
 */
export async function deleteAccount(request: Request): Promise<Response> {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  if (!hasRecentAuth(subject)) {
    return privateJson(
      {
        error: "Sign in again to delete your account.",
        code: RECENT_AUTH_REQUIRED_CODE,
      },
      401,
    );
  }

  const confirmation = await confirmationFromRequest(request);
  if (confirmation !== ACCOUNT_DELETION_CONFIRMATION) {
    return privateJson(
      {
        error: `Deletion requires the exact confirmation phrase: ${ACCOUNT_DELETION_CONFIRMATION}`,
      },
      400,
    );
  }

  try {
    return privateJson(await performAccountDeletion(subject.uid));
  } catch (error) {
    if (error instanceof NetworkIdentityDeletionOwnershipError) {
      return privateJson(
        {
          error: "Transfer resource authority before deleting your account.",
          code: error.code,
          blockers: error.blockers,
        },
        409,
      );
    }
    if (error instanceof AccountDeletionOwnershipError) {
      return privateJson(
        {
          error:
            "Remove all co-owners from your shared Projects before deleting your account.",
          code: "ACCOUNT_DELETION_SHARED_PROJECTS",
          projectIds: error.projectIds,
        },
        409,
      );
    }
    if (error instanceof NetworkIdentityDeletionError) {
      logger.error("Network identity deletion failed", {
        uid: subject.uid,
        error,
      });
      return privateJson(
        { error: "Account cleanup is incomplete. Please retry." },
        500,
      );
    }
    logger.error("Account deletion failed", { uid: subject.uid, error });
    return privateJson(
      { error: "Account deletion failed. Please retry or contact support." },
      500,
    );
  }
}
