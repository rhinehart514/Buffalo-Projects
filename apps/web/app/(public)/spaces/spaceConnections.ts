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
      const composed = await findComposedOrganization(operator.id).catch(
        () => null,
      );
      return {
        id: operator.id,
        name: operator.name,
        href: composed
          ? `/organizations/${encodeURIComponent(composed.projection.organization.slug)}`
          : null,
      } satisfies SpaceOperatorLink;
    }),
  );
  return { events, operators };
}
