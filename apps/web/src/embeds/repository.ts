import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  parseEmbedConfiguration,
  type EmbedConfigurationRepository,
  type EmbedConfigurationV1,
  type EmbedResourceType,
} from "./contracts";

import { adminDb } from "@/services/firebaseAdmin";

export const EMBED_CONFIGURATIONS_COLLECTION = "embedConfigurationsV1" as const;

export function configurationDocumentId(
  resourceType: EmbedResourceType,
  resourceId: string,
): string {
  return `${resourceType}:${resourceId}`;
}

export class FirestoreEmbedConfigurationRepository implements EmbedConfigurationRepository {
  constructor(private readonly db: Firestore = adminDb) {}

  async findByResource(
    resourceType: EmbedResourceType,
    resourceId: string,
  ): Promise<EmbedConfigurationV1 | null> {
    const snapshot = await this.db
      .collection(EMBED_CONFIGURATIONS_COLLECTION)
      .doc(configurationDocumentId(resourceType, resourceId))
      .get();
    if (!snapshot.exists) {
      return null;
    }
    const configuration = parseEmbedConfiguration(snapshot.data());
    if (
      !configuration ||
      configuration.resourceType !== resourceType ||
      configuration.resourceId !== resourceId
    ) {
      throw new Error("Embed configuration does not match its resource path");
    }
    return configuration;
  }
}

export function createEmbedConfigurationRepository(
  db: Firestore = adminDb,
): EmbedConfigurationRepository {
  return new FirestoreEmbedConfigurationRepository(db);
}
