import "server-only";

import type {
  SpaceOperatorLink,
  SpaceRecordConnections,
} from "./SpacePublicView";

import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { readPublishedBuffalo } from "@/composition/publicReads";
import { findComposedOrganization } from "@/composition/runtime";
import type { PublicSpaceProjection } from "@/spaces/projections";
import { todayIso } from "@/time/buffaloDate";
import { logger } from "@/utils/logger";

export async function loadSpaceRecordConnections(
  space: PublicSpaceProjection,
): Promise<SpaceRecordConnections> {
  const today = todayIso();
  const events = [
    ...readPublishedBuffalo(today).events,
    ...(await listPublishedCohortSessions()),
  ].filter((event) => event.placeId === space.placeId);
  const operators = await Promise.all(
    space.operatorOrganizations.map(async (operator) => {
      let href: string | null = null;
      try {
        const composed = await findComposedOrganization(operator.id);
        if (composed) {
          href = `/organizations/${encodeURIComponent(composed.projection.organization.slug)}`;
        }
      } catch (error) {
        logger.warn("[spaces] operator organization unavailable", error);
      }
      return {
        id: operator.id,
        name: operator.name,
        href,
      } satisfies SpaceOperatorLink;
    }),
  );
  return { events, operators };
}
