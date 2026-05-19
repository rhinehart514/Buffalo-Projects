import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function recordDiscoveryEvent(
  event: string,
  properties: Record<string, unknown>,
): Promise<void> {
  try {
    await adminDb.collection("discoveryEvents").add({
      event,
      ...properties,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    logger.warn("Failed to record discovery analytics event", {
      event,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
