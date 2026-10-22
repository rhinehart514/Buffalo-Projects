import "server-only";

import { internshipOfferStore } from "./firestore";
import type { PublicInternshipOffer } from "./schema";

import { isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * Approved offers for public pages. A page still renders the published
 * snapshot when the database is not configured or cannot be read.
 */
export async function approvedInternshipOffers(
  now = new Date(),
): Promise<PublicInternshipOffer[]> {
  if (!isFirebaseAdminConfigured()) {
    return [];
  }
  try {
    return await internshipOfferStore.listPublic(now);
  } catch (error) {
    logger.error("Failed to read approved internship offers", error);
    return [];
  }
}
