import type { BuilderReadModel } from "@/domain/builderContract";
import type { Interest } from "@/interest/contracts";
import type { PresenceMark } from "@/presence/model";
import type { ActorGrant } from "@/projectRecord/core";

/** One thing they said they're doing, and how far it has got. */
export interface SavedThing {
  /** What to call it by when changing it. */
  readonly id: string;
  readonly said: string;
  readonly name: string;
  readonly for: "make" | "sell" | "work" | "idea" | "hire";
  /** What they say they already have. */
  readonly have: string[];
  /** The project of theirs this is, once it is one. */
  readonly projectId: string | null;
  readonly stuck: string | null;
  /** What they sent out for it, and what came back. */
  readonly sent: {
    readonly what: string;
    readonly to: string;
    readonly on: string;
    readonly state: string;
  }[];
}

// What a person's own agent reads about the person: who they are on
// Buffalo Projects, the nights they said they're going to, and what they
// asked to be told about. Only their agent, with a key that reads everything
// of theirs, gets it; none of it is public. An allowlist, so a new builder
// field never reaches an agent by default. Pure.

/** Nights already gone that the answer keeps, newest first. */
const WENT_LIMIT = 5;

export interface PersonNight {
  readonly event: string;
  readonly date: string;
  readonly host: string;
  readonly venue: string | null;
  readonly link: string;
  /** The project they said they'd bring, if any. */
  readonly bringing: string | null;
}

export interface PersonRead {
  /** Null until the person has set up their builder page. */
  readonly profile: {
    readonly name: string;
    readonly handle: string | null;
    readonly line: string | null;
    readonly page: string | null;
  } | null;
  readonly going: readonly PersonNight[];
  readonly went: readonly PersonNight[];
  /** What they told the site they're doing, in their own words. */
  readonly making: readonly SavedThing[];
  readonly interests: readonly {
    readonly kind: Interest["target"]["kind"];
    readonly what: string;
    readonly level: Interest["level"];
    /** Whether the Organization is told it was them. */
    readonly shared: boolean;
    readonly link: string;
    readonly until: string;
  }[];
}

/**
 * Why this grant may not read its person, or null when it may: a key needs
 * the read scope and all of their projects. One limited to some projects
 * reads those and nothing else of theirs.
 */
export function personReadRefusal(
  grant: Pick<ActorGrant, "scopes" | "projectIds">,
): string | null {
  if (grant.scopes === "person") {
    return null;
  }
  if (!grant.scopes.includes("read")) {
    return "This key may not read";
  }
  return grant.projectIds === null
    ? null
    : "This key reaches some projects only, not its person";
}

function nightOf(site: string, mark: PresenceMark): PersonNight {
  return {
    event: mark.eventName,
    date: mark.date,
    host: mark.host,
    venue: mark.venue,
    link: `${site}${mark.eventPath}`,
    bringing: mark.projectTitle,
  };
}

export function personRead(input: {
  readonly site: string;
  readonly builder: Pick<BuilderReadModel, "name" | "handle" | "bio"> | null;
  readonly upcoming: readonly PresenceMark[];
  readonly past: readonly PresenceMark[];
  readonly interests: readonly Interest[];
  readonly making: readonly SavedThing[];
}): PersonRead {
  const { site, builder } = input;
  return {
    profile: builder
      ? {
          name: builder.name,
          handle: builder.handle ?? null,
          line: builder.bio ?? null,
          page: builder.handle ? `${site}/b/${builder.handle}` : null,
        }
      : null,
    going: input.upcoming.map((mark) => nightOf(site, mark)),
    went: input.past.slice(0, WENT_LIMIT).map((mark) => nightOf(site, mark)),
    making: input.making,
    interests: input.interests.map((interest) => ({
      kind: interest.target.kind,
      what: interest.label,
      level: interest.level,
      shared: interest.shared,
      link: `${site}${interest.href}`,
      until: interest.expiresAt,
    })),
  };
}
