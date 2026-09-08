import {
  type SpaceAvailability,
  type SpaceCapability,
  type SpaceRecordV1,
} from "./contracts";
import { isPublicSpace, type SpacePublicationContext } from "./policy";

import {
  type OrganizationIdentity,
  type PlaceIdentity,
  type SourceIdentity,
} from "@/publicData/identity";

export const SPACE_PROJECTION_VERSION = "1.0.0" as const;

export interface SpacePlaceProjection extends PlaceIdentity {
  readonly address?: string;
}

export interface SpaceSourceEvidence extends SourceIdentity {
  /** Compatibility alias for source-owned continuation links. */
  readonly href?: string;
  readonly observedAt: string;
  readonly supports: readonly string[];
}

export interface SpacePublicLinks {
  readonly detail: string;
  readonly correction: string | null;
  readonly request: string | null;
}

/**
 * Public-safe Space projection. It contains no grants, invitations, private
 * requests, Firebase identities, or Buffalo Projects ownership assumptions.
 */
export interface PublicSpaceProjectionV1 {
  readonly schemaVersion: 1;
  readonly projectionVersion: typeof SPACE_PROJECTION_VERSION;
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly placeId: string;
  readonly place: SpacePlaceProjection;
  readonly lifecycle: SpaceRecordV1["lifecycle"];
  readonly operatorOrganizationIds: readonly string[];
  readonly operatorOrganizations: readonly OrganizationIdentity[];
  readonly authoredDescription: string | null;
  readonly canonicalWebsite: string | null;
  readonly publicAccessSummary: string | null;
  readonly publicCapabilities: readonly SpaceCapability[];
  readonly publicAvailability: SpaceAvailability | null;
  readonly cohortRequests: SpaceRecordV1["cohortRequests"];
  readonly allowedEmbedOrigins: readonly string[];
  readonly links: SpacePublicLinks;
  readonly sources: readonly SpaceSourceEvidence[];
  readonly revision: number;
  readonly updatedAt: string;
}

export type PublicSpaceProjection = PublicSpaceProjectionV1;

export interface SpaceProjectionContext {
  readonly place: SpacePlaceProjection | null;
  readonly organizations?: ReadonlyMap<string, OrganizationIdentity>;
  readonly resolveOrganization?: (
    organizationId: string,
  ) => OrganizationIdentity | null;
  readonly sources?: readonly SpaceSourceEvidence[];
  readonly links?: Partial<SpacePublicLinks>;
  readonly publication?: SpacePublicationContext;
  /** Include drafts/paused records for private management previews only. */
  readonly includeUnpublished?: boolean;
}

export class SpaceProjectionError extends Error {
  readonly code: "missing-place" | "missing-operator";

  constructor(code: SpaceProjectionError["code"], message: string) {
    super(message);
    this.name = "SpaceProjectionError";
    this.code = code;
  }
}

function resolveOrganization(
  id: string,
  context: SpaceProjectionContext,
): OrganizationIdentity | null {
  return (
    context.resolveOrganization?.(id) ?? context.organizations?.get(id) ?? null
  );
}

function defaultLinks(record: SpaceRecordV1): SpacePublicLinks {
  return {
    detail: `/spaces/${record.slug}`,
    correction: null,
    // Requests are currently initiated from a managed Cohort. A Space does
    // not have a public booking route; adapters may supply a supported link.
    request: null,
  };
}

function buildProjection(
  record: SpaceRecordV1,
  context: SpaceProjectionContext,
): PublicSpaceProjectionV1 {
  if (!context.place) {
    throw new SpaceProjectionError(
      "missing-place",
      `Space ${record.id} cannot be projected without its canonical Place`,
    );
  }
  const operatorOrganizations = record.operatorOrganizationIds.flatMap((id) => {
    const organization = resolveOrganization(id, context);
    return organization ? [organization] : [];
  });
  if (operatorOrganizations.length !== record.operatorOrganizationIds.length) {
    throw new SpaceProjectionError(
      "missing-operator",
      `Space ${record.id} cannot be projected without every operator Organization`,
    );
  }
  const links = { ...defaultLinks(record), ...context.links };
  return Object.freeze({
    schemaVersion: 1,
    projectionVersion: SPACE_PROJECTION_VERSION,
    id: record.id,
    slug: record.slug,
    displayName: record.displayName,
    placeId: record.placeId,
    place: Object.freeze({ ...context.place }),
    lifecycle: record.lifecycle,
    operatorOrganizationIds: Object.freeze([...record.operatorOrganizationIds]),
    operatorOrganizations: Object.freeze(operatorOrganizations),
    authoredDescription: record.authoredDescription,
    canonicalWebsite: record.canonicalWebsite,
    publicAccessSummary: record.publicAccessSummary,
    publicCapabilities: Object.freeze(
      record.publicCapabilities.map((capability) =>
        Object.freeze({ ...capability }),
      ),
    ),
    publicAvailability: record.publicAvailability
      ? Object.freeze({
          ...record.publicAvailability,
          windows: record.publicAvailability.windows
            ? Object.freeze(
                record.publicAvailability.windows.map((window) =>
                  Object.freeze({ ...window }),
                ),
              )
            : undefined,
        })
      : null,
    cohortRequests: record.cohortRequests,
    allowedEmbedOrigins: Object.freeze([...record.allowedEmbedOrigins]),
    links: Object.freeze(links),
    sources: Object.freeze(
      (context.sources ?? []).map((source) =>
        Object.freeze({
          ...source,
          supports: Object.freeze([...source.supports]),
        }),
      ),
    ),
    revision: record.revision,
    updatedAt: record.updatedAt,
  });
}

/** Build a read projection for a trusted record, including management drafts. */
export function compileSpaceProjection(
  record: SpaceRecordV1,
  context: SpaceProjectionContext,
): PublicSpaceProjectionV1 | null {
  if (!context.includeUnpublished) {
    const publication = context.publication ?? {};
    if (!isPublicSpace(record, publication)) {
      return null;
    }
  }
  try {
    return buildProjection(record, context);
  } catch (error) {
    if (error instanceof SpaceProjectionError) {
      return null;
    }
    throw error;
  }
}

/** Alias emphasizing the public publication gate at call sites. */
export function compilePublicSpaceProjection(
  record: SpaceRecordV1,
  context: SpaceProjectionContext,
): PublicSpaceProjectionV1 | null {
  return compileSpaceProjection(record, {
    ...context,
    includeUnpublished: false,
  });
}

/** Build a private management preview without making it discoverable. */
export function compileSpaceManagementPreview(
  record: SpaceRecordV1,
  context: Omit<SpaceProjectionContext, "includeUnpublished">,
): PublicSpaceProjectionV1 | null {
  return compileSpaceProjection(record, {
    ...context,
    includeUnpublished: true,
  });
}

/** Static composition-root renderer reference for the module manifest. */
export function renderSpaceObject(
  projection: PublicSpaceProjectionV1,
): PublicSpaceProjectionV1 {
  return projection;
}

export interface SpaceOperatorRoleCompatibility {
  readonly organization: OrganizationIdentity;
  readonly role: "independent operator";
  readonly owns: readonly string[];
}

export interface BuffaloProjectsRoleCompatibility {
  readonly organization: OrganizationIdentity;
  readonly role: "prospective technology contributor";
  readonly owns: readonly string[];
  readonly doesNotOwn: readonly string[];
}

export interface SpaceTechnologyCompatibility {
  readonly summary: string;
  readonly capabilities: readonly {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly availability: "planned" | "available";
  }[];
}

export interface LegacySpaceCompatibility {
  /** Historical display copy used only while the existing page migrates. */
  readonly displayName?: string;
  /** Historical status copy used only while the existing page migrates. */
  readonly statusLabel?: string;
  readonly operator: SpaceOperatorRoleCompatibility;
  readonly buffaloProjects: BuffaloProjectsRoleCompatibility;
  readonly technology: SpaceTechnologyCompatibility;
  readonly activationRequirements: readonly string[];
  readonly currentSessions: readonly {
    readonly id: string;
    readonly name: string;
    readonly startsAt: string;
    readonly endsAt: string;
    readonly host: OrganizationIdentity;
    readonly registrationHref: string;
  }[];
  readonly sources: readonly SpaceSourceEvidence[];
  readonly links: {
    readonly detail: string;
    readonly interest: string;
    readonly correction: string;
    readonly request?: string | null;
  };
  /** Computed adapter hint; never persisted on SpaceRecordV1. */
  readonly flagship?: boolean;
}

/**
 * Compatibility shape used by the existing `/spaces` pages. The legacy fields
 * are supplied by an adapter and are intentionally absent from the canonical
 * record and modern projection.
 */
export type LegacyPublicSpace = PublicSpaceProjectionV1 &
  LegacySpaceCompatibility & {
    readonly place: SpacePlaceProjection & { readonly address: string };
    readonly status: "planned" | "active";
    readonly statusLabel: string;
    readonly flagship: boolean;
  };

export function addLegacySpaceCompatibility(
  projection: PublicSpaceProjectionV1,
  compatibility: LegacySpaceCompatibility,
): LegacyPublicSpace {
  const address = projection.place.address;
  if (!address) {
    throw new SpaceProjectionError(
      "missing-place",
      `Legacy Space compatibility requires an address for ${projection.id}`,
    );
  }
  const status = projection.lifecycle === "active" ? "active" : "planned";
  const statusLabel =
    compatibility.statusLabel ??
    (status === "active" ? "Active Space" : "Planned Space");
  return Object.freeze({
    ...projection,
    ...(compatibility.displayName
      ? { displayName: compatibility.displayName }
      : {}),
    place: Object.freeze({ ...projection.place, address }),
    status,
    statusLabel,
    flagship: compatibility.flagship === true,
    operator: Object.freeze({
      ...compatibility.operator,
      owns: Object.freeze([...compatibility.operator.owns]),
    }),
    buffaloProjects: Object.freeze({
      ...compatibility.buffaloProjects,
      owns: Object.freeze([...compatibility.buffaloProjects.owns]),
      doesNotOwn: Object.freeze([...compatibility.buffaloProjects.doesNotOwn]),
    }),
    technology: Object.freeze({
      ...compatibility.technology,
      capabilities: Object.freeze(
        compatibility.technology.capabilities.map((capability) =>
          Object.freeze({ ...capability }),
        ),
      ),
    }),
    activationRequirements: Object.freeze([
      ...compatibility.activationRequirements,
    ]),
    currentSessions: Object.freeze(
      compatibility.currentSessions.map((session) =>
        Object.freeze({ ...session }),
      ),
    ),
    sources: Object.freeze(
      compatibility.sources.map((source) =>
        Object.freeze({
          ...source,
          supports: Object.freeze([...source.supports]),
        }),
      ),
    ),
    links: Object.freeze({
      ...compatibility.links,
      request: compatibility.links.request ?? projection.links.request,
    }),
  });
}
