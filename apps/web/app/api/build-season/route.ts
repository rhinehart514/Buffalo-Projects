import { createHash } from "node:crypto";

import { createBuildSeasonSignupHandler } from "./handler";

import { sendBuildSeasonConfirmation } from "@/buildSeason/confirmationEmail";
import {
  buildSeasonEmailKey,
  createBuildSeasonUnsubscribeToken,
} from "@/buildSeason/links";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export const runtime = "nodejs";

const handle = createBuildSeasonSignupHandler({
  siteOrigin: new URL(getSiteUrl()).origin,
  allowRequestOrigin: process.env.NODE_ENV !== "production",
  limit: (request) => enforce("api.build-season-public", ipIdentifier(request)),
  save: async ({ email, role, notify }) => {
    // One record per email, plus one per piece someone asked to hear about.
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
      return;
    }
    try {
      const mailer = await configuredMailer();
      if (!mailer) {
        return;
      }
      const site = getSiteUrl();
      const token = createBuildSeasonUnsubscribeToken(emailKey);
      await sendBuildSeasonConfirmation(mailer, {
        to: email,
        notify,
        unsubscribeUrl: `${site}/api/build-season/unsubscribe/${token}`,
        pageUrl: notify
          ? `${site}/build-season/${notify.piece}`
          : `${site}/build-season`,
      });
    } catch (error) {
      logger.error("Build Season confirmation email failed", error);
    }
  },
});

export async function POST(request: Request) {
  return handle(request);
}
