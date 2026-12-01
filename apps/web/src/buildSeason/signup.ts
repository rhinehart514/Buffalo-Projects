import "server-only";

import { createHash } from "node:crypto";

import { sendBuildSeasonConfirmation } from "./confirmationEmail";
import {
  buildSeasonEmailKey,
  createBuildSeasonUnsubscribeToken,
} from "./links";
import type { BuildSeasonNotifyWhen, BuildSeasonPieceId } from "./pieces";

import { adminDb } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export type BuildSeasonRole = "builder" | "organization";

export interface BuildSeasonSignup {
  email: string;
  role: BuildSeasonRole;
  notify?: { piece: BuildSeasonPieceId; when: BuildSeasonNotifyWhen };
}

/**
 * Stores one sign-up and sends its one confirmation email, once. One record
 * per email, plus one per piece someone asked to hear about; a repeat never
 * reveals or overwrites the first. Shared by `/api/build-season` and the
 * email door, so both write the same record.
 */
export async function saveBuildSeasonSignup({
  email,
  role,
  notify,
}: BuildSeasonSignup): Promise<{ created: boolean }> {
  const key = notify
    ? `build-season-2027:${email}:${notify.piece}`
    : `build-season-2027:${email}`;
  const id = createHash("sha256").update(key).digest("hex");
  const emailKey = buildSeasonEmailKey(email);
  const reference = adminDb.collection("buildSeasonInterest").doc(id);
  const created = await adminDb.runTransaction(async (transaction) => {
    const existing = await transaction.get(reference);
    if (existing.exists) {
      return false;
    }
    transaction.create(reference, {
      email,
      emailKey,
      role,
      consent: true,
      season: "2027",
      consentVersion: notify
        ? "build-season-notify-v1"
        : "build-season-drop-v1",
      piece: notify?.piece ?? null,
      notifyWhen: notify?.when ?? null,
      createdAt: new Date().toISOString(),
    });
    return true;
  });
  // The confirmation goes once per record. A failed send never fails the
  // sign-up: the record is what counts.
  if (!created || !emailKey) {
    return { created };
  }
  try {
    const mailer = await configuredMailer();
    if (!mailer) {
      return { created };
    }
    const site = getSiteUrl();
    const token = createBuildSeasonUnsubscribeToken(emailKey);
    await sendBuildSeasonConfirmation(mailer, {
      to: email,
      notify,
      unsubscribeUrl: `${site}/api/build-season/unsubscribe/${token}`,
      pageUrl: notify
        ? `${site}/about#${notify.piece}`
        : `${site}/about#building`,
    });
  } catch (error) {
    logger.error("Build Season confirmation email failed", error);
  }
  return { created };
}
