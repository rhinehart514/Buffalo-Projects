import {
  organizationIdentityStateSchema,
  organizationLifecycleSchema,
  organizationLinkSchema,
  organizationStewardshipSchema,
} from "@buffalo/schema";
import type {
  CompiledSurface,
  GrantedProjectionPermission,
  SurfaceProjectionInput,
} from "@buffalo/surface-runtime";
import { parseSerializableValue } from "@buffalo/surface-runtime";
import { z } from "zod";

import type {
  OrganizationEventReferenceV1,
  OrganizationJobReferenceV1,
  OrganizationPublicProjectionV1,
  OrganizationSourceReferenceV1,
} from "@/organizations/contracts";

type OrganizationSummary = OrganizationPublicProjectionV1["organization"];

const organizationSummarySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    displayName: z.string(),
    aliases: z.array(z.string()),
    identityState: organizationIdentityStateSchema,
    lifecycle: organizationLifecycleSchema,
    stewardship: organizationStewardshipSchema,
    canonicalWebsite: z.string().nullable(),
    authoredDescription: z.string().nullable(),
    authoredLinks: z.array(organizationLinkSchema),
    revision: z.number().int().nonnegative(),
  })
  .strict() satisfies z.ZodType<OrganizationSummary>;

export interface OrganizationObjectViewModel {
  readonly kind: "organization-object";
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly aliases: readonly string[];
  readonly identityState: OrganizationSummary["identityState"];
  readonly lifecycle: OrganizationSummary["lifecycle"];
  readonly stewardship: OrganizationSummary["stewardship"];
  readonly canonicalWebsite: string | null;
  readonly authoredDescription: string | null;
  readonly authoredLinks: OrganizationSummary["authoredLinks"];
  readonly revision: number;
  readonly organization: OrganizationSummary;
  readonly jobs: readonly OrganizationJobReferenceV1[];
  readonly events: readonly OrganizationEventReferenceV1[];
  readonly sources: readonly OrganizationSourceReferenceV1[];
  readonly observedLocations: readonly string[];
  readonly corrections: OrganizationPublicProjectionV1["corrections"];
  readonly generatedAt: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly continuationUrl: string | null;
}

function organizationPage(slug: string): string {
  return `/organizations/${encodeURIComponent(slug)}`;
}

function sourceForProjection(projection: OrganizationPublicProjectionV1): {
  readonly id: string;
  readonly label: string;
  readonly url: string;
} {
  const source = projection.sources[0];
  if (source) {
    return {
      id: source.sourceId,
      label: source.ownerName,
      url: source.canonicalUrl,
    };
  }

  const website = projection.organization.canonicalWebsite;
  if (website) {
    return {
      id: `organization:${projection.organization.id}`,
      label: projection.organization.displayName,
      url: website,
    };
  }

  return {
    id: "organizations.public-index",
    label: "Buffalo Projects public record",
    url: "https://buffaloprojects.com",
  };
}

/** Adapt a public Organization projection to the shared Object contract. */
export function projectOrganization(
  projection: OrganizationPublicProjectionV1,
  permission: GrantedProjectionPermission,
): SurfaceProjectionInput {
  const source = sourceForProjection(projection);
  const detailPath = organizationPage(projection.organization.slug);
  return {
    id: projection.organization.id,
    recordType: "organizations.organization",
    state:
      projection.jobs.length > 0 || projection.events.length > 0
        ? "return"
        : "first_use",
    allowedSurfaces: ["object"],
    minimumSurface: "object",
    source,
    observation: { observedAt: projection.generatedAt },
    uncertainty: {
      level:
        projection.organization.identityState === "provisional"
          ? "provisional-identity"
          : "source-backed",
      note:
        projection.organization.identityState === "provisional"
          ? "This Organization identity is provisional and remains scoped to the observed sources."
          : undefined,
    },
    authority: {
      kind: "organization",
      id: projection.organization.id,
      label: projection.organization.displayName,
    },
    nextAction: {
      id: "organization-source",
      label:
        source.id === "organizations.public-index"
          ? "Review record"
          : "View source",
      href:
        source.id === "organizations.public-index" ? detailPath : source.url,
    },
    permission,
    data: {
      generatedAt: projection.generatedAt,
      organization: parseSerializableValue(projection.organization),
      jobs: parseSerializableValue(projection.jobs),
      events: parseSerializableValue(projection.events),
      sources: parseSerializableValue(projection.sources),
      observedLocations: parseSerializableValue(projection.observedLocations),
      corrections: parseSerializableValue(projection.corrections),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function summaryFromSurface(surface: CompiledSurface): OrganizationSummary {
  const candidate = surface.projection.data?.["organization"];
  const parsed = organizationSummarySchema.safeParse(candidate);
  if (parsed.success) {
    return parsed.data;
  }

  return {
    id: surface.projection.id,
    slug: "organization",
    displayName: surface.slots.authority.label,
    aliases: [],
    identityState: "provisional",
    lifecycle: "active",
    stewardship: "unclaimed",
    canonicalWebsite: null,
    authoredDescription: null,
    authoredLinks: [],
    revision: 0,
  };
}

function arrayFromSurface<T>(
  surface: CompiledSurface,
  key: string,
): readonly T[] {
  const value = surface.projection.data?.[key];
  return Array.isArray(value) ? (value as readonly T[]) : [];
}

/** Render the Organization Object without importing persistence or routes. */
export function renderOrganizationObject(
  surface: CompiledSurface,
): OrganizationObjectViewModel {
  const organization = summaryFromSurface(surface);
  const data = surface.projection.data ?? {};
  const corrections = isRecord(data["corrections"])
    ? (data["corrections"] as OrganizationPublicProjectionV1["corrections"])
    : {
        href: organizationPage(organization.slug),
        note: "Review this record.",
      };

  return Object.freeze({
    kind: "organization-object" as const,
    id: organization.id,
    slug: organization.slug,
    displayName: organization.displayName,
    aliases: organization.aliases,
    identityState: organization.identityState,
    lifecycle: organization.lifecycle,
    stewardship: organization.stewardship,
    canonicalWebsite: organization.canonicalWebsite,
    authoredDescription: organization.authoredDescription,
    authoredLinks: organization.authoredLinks,
    revision: organization.revision,
    organization,
    jobs: arrayFromSurface<OrganizationJobReferenceV1>(surface, "jobs"),
    events: arrayFromSurface<OrganizationEventReferenceV1>(surface, "events"),
    sources: arrayFromSurface<OrganizationSourceReferenceV1>(
      surface,
      "sources",
    ),
    observedLocations: arrayFromSurface<string>(surface, "observedLocations"),
    corrections,
    generatedAt:
      typeof data["generatedAt"] === "string"
        ? data["generatedAt"]
        : surface.slots.observation.observedAt,
    sourceLabel: surface.slots.source.label,
    sourceUrl: surface.slots.source.url,
    continuationUrl: surface.slots.nextAction.href ?? null,
  });
}

export function isOrganizationObjectViewModel(
  value: unknown,
): value is OrganizationObjectViewModel {
  if (!isRecord(value)) {
    return false;
  }
  return (
    value["kind"] === "organization-object" &&
    typeof value["id"] === "string" &&
    typeof value["slug"] === "string" &&
    typeof value["displayName"] === "string" &&
    Array.isArray(value["jobs"]) &&
    Array.isArray(value["events"]) &&
    Array.isArray(value["sources"])
  );
}
