import {
  parseEmbedConfiguration,
  type EmbedConfigurationRepository,
  type EmbedConfigurationV1,
} from "./contracts";
import { normalizeExactHttpsOrigins } from "./origins";

import type { PublicSpaceProjectionV1 } from "@/spaces/projections";

interface SpaceConfigurationDependencies {
  readonly configurations: EmbedConfigurationRepository;
  readonly resolveSpace: (
    id: string,
  ) => Promise<PublicSpaceProjectionV1 | null>;
}

/** The published operator record remains the upper bound on framing access. */
export function withSpaceConfiguration({
  configurations,
  resolveSpace,
}: SpaceConfigurationDependencies): EmbedConfigurationRepository {
  return {
    async findByResource(
      resourceType,
      resourceId,
    ): Promise<EmbedConfigurationV1 | null> {
      const raw = await configurations.findByResource(resourceType, resourceId);
      const existing = raw === null ? null : parseEmbedConfiguration(raw);
      if (
        raw !== null &&
        (!existing ||
          existing.resourceType !== resourceType ||
          existing.resourceId !== resourceId)
      ) {
        throw new Error("Embed configuration does not match its resource");
      }
      if (resourceType !== "space") {
        return existing;
      }

      const space = await resolveSpace(resourceId);
      if (!space || space.id !== resourceId || space.lifecycle !== "active") {
        return null;
      }
      const operatorOrigins = normalizeExactHttpsOrigins(
        space.allowedEmbedOrigins,
      );
      if (!operatorOrigins) {
        return null;
      }

      if (existing) {
        const configuredOrigins = normalizeExactHttpsOrigins(
          existing.allowedOrigins,
        );
        if (!configuredOrigins) {
          return null;
        }
        return {
          ...existing,
          allowedOrigins: configuredOrigins.filter((origin) =>
            operatorOrigins.includes(origin),
          ),
        };
      }
      if (operatorOrigins.length === 0) {
        return null;
      }
      return {
        schemaVersion: 1,
        id: space.id,
        resourceType: "space",
        resourceId: space.id,
        projectionVersion: "space.v1",
        sections: ["identity", "availability", "participation"],
        theme: "system",
        locale: "en-US",
        canonicalAction: "new-tab",
        allowedOrigins: operatorOrigins,
        createdAt: space.updatedAt,
        updatedAt: space.updatedAt,
        revokedAt: null,
      };
    },
  };
}
