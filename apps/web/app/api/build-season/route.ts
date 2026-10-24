import { createHash } from "node:crypto";

import { createBuildSeasonSignupHandler } from "./handler";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";

export const runtime = "nodejs";

const handle = createBuildSeasonSignupHandler({
  siteOrigin: new URL(getSiteUrl()).origin,
  allowRequestOrigin: process.env.NODE_ENV !== "production",
  limit: (request) => enforce("api.build-season-public", ipIdentifier(request)),
  save: async ({ email, role }) => {
    const id = createHash("sha256")
      .update(`build-season-2027:${email}`)
      .digest("hex");
    const reference = adminDb.collection("buildSeasonInterest").doc(id);
    await adminDb.runTransaction(async (transaction) => {
      const existing = await transaction.get(reference);
      if (!existing.exists) {
        transaction.create(reference, {
          email,
          role,
          consent: true,
          season: "2027",
          consentVersion: "build-season-drop-v1",
          createdAt: new Date().toISOString(),
        });
      }
    });
  },
});

export async function POST(request: Request) {
  return handle(request);
}
