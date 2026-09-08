import { defineSpaceRecord, type SpaceRecordV1 } from "./contracts";
import {
  addLegacySpaceCompatibility,
  compileSpaceManagementPreview,
  type LegacyPublicSpace,
  type LegacySpaceCompatibility,
  type PublicSpaceProjection,
  type SpacePlaceProjection,
  type SpaceSourceEvidence,
} from "./projections";

import {
  organizationIdentity,
  placeIdentity,
  sourceIdentity,
  type OrganizationIdentity,
  type PlaceIdentity,
  type SourceIdentity,
} from "@/publicData/identity";

/** Compatibility status retained for the existing public page. */
export type PublicSpaceStatus = "planned" | "active";

export type SpaceOperatorRole = LegacySpaceCompatibility["operator"];
export type BuffaloProjectsSpaceRole =
  LegacySpaceCompatibility["buffaloProjects"];
export type SpaceTechnologyCapability =
  LegacySpaceCompatibility["technology"]["capabilities"][number];
export type PublicSpaceSession =
  LegacySpaceCompatibility["currentSessions"][number];

/** Existing page callers continue to receive this adapter shape. */
export type PublicSpace = LegacyPublicSpace;

export const SPACE_PLANNING_SOURCE: SpaceSourceEvidence = {
  ...sourceIdentity(
    "Buffalo Projects",
    "https://buffaloprojects.com/open-cohort",
  ),
  href: "/open-cohort",
  observedAt: "2026-09-02T00:00:00.000Z",
  supports: [
    "The 469 Franklin Space remains a planned migration record",
    "The first working room remains planned rather than scheduled",
    "Interest intake is open",
  ],
};

const FRANKLIN_OPERATOR = organizationIdentity("469 Franklin Makerspace", {
  sourceId: SPACE_PLANNING_SOURCE.id,
});

const FRANKLIN_PLACE: SpacePlaceProjection & { readonly address: string } = {
  ...placeIdentity("469 Franklin Makerspace", {
    sourceId: SPACE_PLANNING_SOURCE.id,
  }),
  address: "469 Franklin Street, Buffalo, NY",
};

/**
 * The only checked-in record is a migration seed. It is a draft owned by the
 * 469 operator relationship. Flagship selection does not activate it. The
 * operator must accept, author, and publish it before it enters the modern
 * public projection.
 */
export const LEGACY_469_SPACE_RECORD: Readonly<SpaceRecordV1> =
  defineSpaceRecord({
    schemaVersion: 1,
    id: "space:469-franklin",
    slug: "469-franklin",
    displayName: "469 Franklin",
    placeId: FRANKLIN_PLACE.id,
    lifecycle: "draft",
    operatorOrganizationIds: [FRANKLIN_OPERATOR.id],
    authoredDescription: null,
    canonicalWebsite: null,
    publicAccessSummary: null,
    publicCapabilities: [],
    publicAvailability: null,
    cohortRequests: "invited",
    allowedEmbedOrigins: [],
    createdAt: "2026-09-02T00:00:00.000Z",
    updatedAt: "2026-09-02T00:00:00.000Z",
    revision: 1,
  });

export const SPACE_RECORDS: readonly SpaceRecordV1[] = Object.freeze([
  LEGACY_469_SPACE_RECORD,
]);

const ORGANIZATIONS = new Map<string, OrganizationIdentity>([
  [FRANKLIN_OPERATOR.id, FRANKLIN_OPERATOR],
]);

const PLACES = new Map<string, SpacePlaceProjection>([
  [FRANKLIN_PLACE.id, FRANKLIN_PLACE],
]);

/**
 * Compatibility-only context for the old 469 page. This copy is not loaded
 * into the canonical record and cannot authorize or publish anything.
 */
const FRANKLIN_COMPATIBILITY: LegacySpaceCompatibility = {
  displayName: "469 Franklin",
  statusLabel: "Draft Space record",
  operator: {
    organization: FRANKLIN_OPERATOR,
    role: "independent operator",
    owns: ["property access", "building rules", "operator-owned equipment"],
  },
  buffaloProjects: {
    organization: organizationIdentity("Buffalo Projects", {
      sourceId: SPACE_PLANNING_SOURCE.id,
    }),
    role: "prospective technology contributor",
    owns: [
      "Buffalo Projects technology",
      "the Buffalo Projects working-room proposal",
      "its own facilitation and follow-through if a room is confirmed",
    ],
    doesNotOwn: [
      "the property",
      "independently hosted events",
      "event registration or attendance decisions",
    ],
  },
  technology: {
    summary:
      "Buffalo Projects is exploring technology that 469 Franklin could choose to use without giving up control of the Space or its operations.",
    capabilities: [
      {
        id: "project-context",
        name: "Project context",
        description:
          "Technology that helps a Builder understand and carry forward the real Project they own.",
        availability: "planned",
      },
      {
        id: "local-intelligence",
        name: "Local intelligence",
        description:
          "Source-backed local Jobs, Events, Organizations, and places connected to the work.",
        availability: "planned",
      },
      {
        id: "work-preparation",
        name: "Work preparation",
        description:
          "Tools for preparing useful applications, briefs, plans, and other Work Products.",
        availability: "planned",
      },
      {
        id: "session-continuity",
        name: "Session continuity",
        description:
          "A way to preserve context and explicit follow-through beyond one in-person Session.",
        availability: "planned",
      },
    ],
  },
  activationRequirements: [
    "469 Franklin accepts the operator relationship and grants a manager authority",
    "The Place identity and address are confirmed by an authoritative source",
    "Confirmed access, schedule, capacity, equipment, and accessibility",
    "Confirmed conduct, safety, cancellation, emergency, communication, and follow-through responsibility",
    "Operator-authored public information and participation terms",
  ],
  currentSessions: [],
  sources: [SPACE_PLANNING_SOURCE],
  links: {
    detail: "/spaces/469-franklin",
    interest: "/open-cohort",
    correction: "mailto:hi@buffaloprojects.com?subject=Space%20correction",
  },
  // This is a temporary page compatibility hint, not canonical domain state.
  flagship: true,
};

const PUBLIC_COMPATIBILITY_INDEX: readonly PublicSpace[] = Object.freeze(
  SPACE_RECORDS.flatMap((record) => {
    const place = PLACES.get(record.placeId);
    const projection = compileSpaceManagementPreview(record, {
      place: place ?? null,
      organizations: ORGANIZATIONS,
      sources: FRANKLIN_COMPATIBILITY.sources,
      links: {
        detail: FRANKLIN_COMPATIBILITY.links.detail,
        correction: FRANKLIN_COMPATIBILITY.links.correction,
        request: FRANKLIN_COMPATIBILITY.links.interest,
      },
    });
    if (!projection) {
      return [];
    }
    return [addLegacySpaceCompatibility(projection, FRANKLIN_COMPATIBILITY)];
  }),
);

const PUBLIC_COMPATIBILITY_BY_SLUG = new Map(
  PUBLIC_COMPATIBILITY_INDEX.map((space) => [space.slug, space]),
);

/**
 * Returns legacy page projections. New code should use
 * `getOperatorControlledSpaceProjections` and avoid compatibility fields.
 */
export function getPublicSpacesIndex(): readonly PublicSpace[] {
  return PUBLIC_COMPATIBILITY_INDEX;
}

/** Finds a Space for current pages without treating every Place as a Space. */
export function getPublicSpaceBySlug(slug: string): PublicSpace | null {
  return PUBLIC_COMPATIBILITY_BY_SLUG.get(slug.trim()) ?? null;
}

/** Exact Place identity lookup used by Event linkage and the Map. */
export function getPublicSpaceByPlaceId(placeId: string): PublicSpace | null {
  return (
    PUBLIC_COMPATIBILITY_INDEX.find((space) => space.place.id === placeId) ??
    null
  );
}

/** Canonical migration records, without page-only Buffalo Projects fields. */
export function getSpaceRecords(): readonly SpaceRecordV1[] {
  return SPACE_RECORDS;
}

export function getSpaceRecordById(spaceId: string): SpaceRecordV1 | null {
  return SPACE_RECORDS.find((record) => record.id === spaceId.trim()) ?? null;
}

export function getSpaceRecordBySlug(slug: string): SpaceRecordV1 | null {
  return SPACE_RECORDS.find((record) => record.slug === slug.trim()) ?? null;
}

/**
 * Return operator-controlled management/public projections. Draft records are
 * included only when requested explicitly; no draft is silently advertised as
 * an active Space.
 */
export function getOperatorControlledSpaceProjections(
  options: {
    readonly includeUnpublished?: boolean;
  } = {},
): readonly PublicSpaceProjection[] {
  return Object.freeze(
    SPACE_RECORDS.flatMap((record) => {
      const projection = compileSpaceManagementPreview(record, {
        place: PLACES.get(record.placeId) ?? null,
        organizations: ORGANIZATIONS,
        sources: [SPACE_PLANNING_SOURCE],
      });
      if (
        !projection ||
        (!options.includeUnpublished && record.lifecycle !== "active")
      ) {
        return [];
      }
      return [projection];
    }),
  );
}

export function getPublicSpaceProjectionBySlug(
  slug: string,
): PublicSpaceProjection | null {
  return (
    getOperatorControlledSpaceProjections().find(
      (space) => space.slug === slug.trim(),
    ) ?? null
  );
}

/** Resolve the canonical Place used for a Space without label matching. */
export function resolveSpacePlace(
  placeId: string,
): SpacePlaceProjection | null {
  return PLACES.get(placeId.trim()) ?? null;
}

/** Compatibility alias for Event linkage callers. */
export { getPublicSpacesIndex as getPublishedSpacesIndex };

export type { PlaceIdentity, SourceIdentity };
