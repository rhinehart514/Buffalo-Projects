import {
  organizationIdentity,
  placeIdentity,
  sourceIdentity,
  type OrganizationIdentity,
  type PlaceIdentity,
  type SourceIdentity,
} from "@/publicData/identity";

export type PublicSpaceStatus = "planned" | "active";

export interface SpaceOperatorRole {
  readonly organization: OrganizationIdentity;
  readonly role: "independent operator";
  readonly owns: readonly string[];
}

export interface BuffaloProjectsSpaceRole {
  readonly organization: OrganizationIdentity;
  readonly role: "technology and working-session provider";
  readonly owns: readonly string[];
  readonly doesNotOwn: readonly string[];
}

export interface SpaceTechnologyCapability {
  readonly id:
    | "project-context"
    | "local-intelligence"
    | "work-preparation"
    | "session-continuity";
  readonly name: string;
  readonly description: string;
  readonly availability: "planned" | "available";
}

export interface SpaceSourceEvidence extends SourceIdentity {
  readonly href: string;
  readonly observedAt: string;
  readonly supports: readonly string[];
}

export interface PublicSpaceSession {
  readonly id: string;
  readonly name: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly host: OrganizationIdentity;
  readonly registrationHref: string;
}

export interface PublicSpace {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly place: PlaceIdentity & {
    readonly address: string;
  };
  readonly operator: SpaceOperatorRole;
  readonly buffaloProjects: BuffaloProjectsSpaceRole;
  readonly status: PublicSpaceStatus;
  readonly statusLabel: string;
  readonly flagship: boolean;
  readonly technology: {
    readonly summary: string;
    readonly capabilities: readonly SpaceTechnologyCapability[];
  };
  readonly activationRequirements: readonly string[];
  readonly currentSessions: readonly PublicSpaceSession[];
  readonly links: {
    readonly detail: string;
    readonly interest: string;
    readonly correction: string;
  };
  readonly sources: readonly SpaceSourceEvidence[];
}

const planningSource: SpaceSourceEvidence = {
  ...sourceIdentity(
    "Buffalo Projects",
    "https://buffaloprojects.com/open-cohort",
  ),
  href: "/open-cohort",
  observedAt: "2026-09-02T00:00:00.000Z",
  supports: [
    "469 Franklin is the intended first Space",
    "The first working room remains planned rather than scheduled",
    "Interest intake is open",
  ],
};

const FRANKLIN_SPACE: PublicSpace = {
  id: "space:469-franklin",
  slug: "469-franklin",
  displayName: "Buffalo Projects at 469 Franklin",
  place: {
    ...placeIdentity("469 Franklin Makerspace", {
      sourceId: planningSource.id,
    }),
    address: "469 Franklin Street, Buffalo, NY",
  },
  operator: {
    organization: organizationIdentity("469 Franklin Makerspace", {
      sourceId: planningSource.id,
    }),
    role: "independent operator",
    owns: ["property access", "building rules", "operator-owned equipment"],
  },
  buffaloProjects: {
    organization: organizationIdentity("Buffalo Projects", {
      sourceId: planningSource.id,
    }),
    role: "technology and working-session provider",
    owns: [
      "Buffalo Projects technology",
      "working-room format",
      "facilitation",
      "follow-through",
    ],
    doesNotOwn: [
      "the property",
      "independently hosted events",
      "event registration or attendance decisions",
    ],
  },
  status: "planned",
  statusLabel: "Planned first Space",
  flagship: true,
  technology: {
    summary:
      "Planned in-person access to Buffalo Projects technology for understanding Projects, finding local paths, preparing real work, and continuing after a Session.",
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
    "Operator-confirmed identity and permission",
    "Explicit operator and Buffalo Projects responsibilities",
    "Confirmed access, schedule, capacity, equipment, and accessibility",
    "Confirmed conduct, safety, cancellation, emergency, communication, and follow-through responsibility",
    "Confirmed Host, registration owner, and participation terms",
    "At least one confirmed Session",
  ],
  currentSessions: [],
  links: {
    detail: "/spaces/469-franklin",
    interest: "/open-cohort",
    correction: "mailto:hi@buffaloprojects.com?subject=Space%20correction",
  },
  sources: [planningSource],
};

const PUBLIC_SPACES: readonly PublicSpace[] = [FRANKLIN_SPACE];
const PUBLIC_SPACE_BY_SLUG = new Map(
  PUBLIC_SPACES.map((space) => [space.slug, space]),
);

/** Returns the current published Space projections, including honest planned states. */
export function getPublicSpacesIndex(): readonly PublicSpace[] {
  return PUBLIC_SPACES;
}

/** Finds one published Space without treating every Place as a Space. */
export function getPublicSpaceBySlug(slug: string): PublicSpace | null {
  return PUBLIC_SPACE_BY_SLUG.get(slug) ?? null;
}
