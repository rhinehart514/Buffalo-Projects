import { createHash, randomBytes } from "crypto";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { adminDb } from "@/services/firebaseAdmin";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Mint (or rotate) a builder's inbound webhook token. Stores only the hash;
 * returns the plaintext once. Prefixed `wh_` to disambiguate from `bp_` api keys.
 */
export async function mintWebhookToken(builderId: string): Promise<string> {
  const token = `wh_${randomBytes(16).toString("hex")}`;
  await adminDb
    .collection("builders")
    .doc(builderId)
    .update({ webhookTokenHash: hashToken(token) });
  return token;
}

/** Whether a builder already has a webhook token (for the settings UI state). */
export async function hasWebhookToken(builderId: string): Promise<boolean> {
  const snap = await adminDb.collection("builders").doc(builderId).get();
  return Boolean(
    (snap.data() as { webhookTokenHash?: string })?.webhookTokenHash,
  );
}

/**
 * Resolve a webhook token to a builder id, or null when it matches nobody.
 * Token must start with `wh_`. Lookup is by stored hash.
 */
export async function builderIdForWebhookToken(
  token: string,
): Promise<string | null> {
  if (!token || !token.startsWith("wh_")) {
    return null;
  }
  const snap = await adminDb
    .collection("builders")
    .where("webhookTokenHash", "==", hashToken(token))
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const builder = snap.docs[0]!;
  if (isBuilderAccountDisabled(builder.data())) {
    return null;
  }
  return builder.id;
}
