import {
  describeAge,
  instantMs,
  newestInstant,
  type Freshness,
} from "./freshness";

import type {
  PublicBuilderClient,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

/** One dated thing that happened, from public evidence only. */
export interface RecordEvent {
  readonly id: string;
  /** Milliseconds since the epoch. */
  readonly at: number;
  readonly label: string;
}

export type PersonEvidenceKind =
  | "project"
  | "update"
  | "github"
  | "vouch"
  | "credit";

export interface PersonBacker {
  readonly name: string;
  readonly role: string | null;
}

export interface OrganizationBacker {
  readonly name: string;
  readonly slug: string | null;
}

export interface PersonPulse {
  /** The newest public evidence of any kind; null when there is none. */
  readonly newestAt: number | null;
  readonly newestKind: PersonEvidenceKind | null;
  readonly freshness: Freshness | null;
  /** People who completed a visible vouch, once each, newest first. */
  readonly people: readonly PersonBacker[];
  /** Organizations that credit this person's work, once each. */
  readonly organizations: readonly OrganizationBacker[];
  /** Newest first, at most `limit`. */
  readonly events: readonly RecordEvent[];
}

export interface PersonPulseInput {
  readonly builder: Pick<PublicBuilderClient, "githubStats">;
  readonly projects: readonly Pick<
    PublicProjectClient,
    "id" | "title" | "lastActiveAt"
  >[];
  readonly vouches: readonly Pick<
    PublicVouchClient,
    "id" | "authorName" | "authorRole" | "completedAt"
  >[];
  readonly workEntries: readonly Pick<
    PublicWorkEntryClient,
    "id" | "title" | "occurredAt"
  >[];
  readonly credits: readonly Pick<
    PublicEngagementCredit,
    | "id"
    | "label"
    | "organizationName"
    | "organizationSlug"
    | "projectTitle"
    | "creditedAt"
  >[];
  readonly nowMs: number;
  readonly limit?: number;
}

const DEFAULT_LIMIT = 8;
const COMMIT_WINDOW_MS = 7 * 86_400_000;

/**
 * What a visitor can verify about a person without trusting their own words:
 * the newest public evidence, who else stands behind the work, and a short
 * dated list of what happened. Private work never reaches this function; its
 * inputs are the public projection.
 */
export function personPulse(input: PersonPulseInput): PersonPulse {
  const events: Array<RecordEvent & { kind: PersonEvidenceKind }> = [];
  const push = (
    kind: PersonEvidenceKind,
    id: string,
    at: ReturnType<typeof instantMs>,
    label: string,
  ) => {
    if (at !== null && at <= input.nowMs + 86_400_000) {
      events.push({ kind, id, at, label });
    }
  };

  for (const project of input.projects) {
    push(
      "project",
      `project:${project.id}`,
      instantMs(project.lastActiveAt),
      `Shipped ${project.title}`,
    );
  }
  for (const entry of input.workEntries) {
    push(
      "update",
      `update:${entry.id}`,
      instantMs(entry.occurredAt),
      `Posted an update: ${entry.title}`,
    );
  }
  for (const vouch of input.vouches) {
    const who = vouch.authorName?.trim();
    push(
      "vouch",
      `vouch:${vouch.id}`,
      instantMs(vouch.completedAt),
      who ? `${who} vouched for the work` : "Someone vouched for the work",
    );
  }
  for (const credit of input.credits) {
    push(
      "credit",
      `credit:${credit.id}`,
      instantMs(credit.creditedAt),
      `${credit.label} ${credit.organizationName}: ${credit.projectTitle}`,
    );
  }

  // GitHub: one line for the last week of public commits, not one per commit.
  const commits = input.builder.githubStats?.recentCommits ?? [];
  const recent = commits
    .map((commit) => instantMs(commit.date))
    .filter(
      (ms): ms is number => ms !== null && ms <= input.nowMs + 86_400_000,
    );
  const newestCommit = recent.length ? Math.max(...recent) : null;
  if (newestCommit !== null) {
    const inWindow = recent.filter(
      (ms) => newestCommit - ms <= COMMIT_WINDOW_MS,
    ).length;
    push(
      "github",
      "github:recent",
      newestCommit,
      inWindow === 1
        ? "Pushed 1 commit to GitHub"
        : `Pushed ${inWindow} commits to GitHub`,
    );
  }

  events.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
  const newest = events[0] ?? null;

  const people: PersonBacker[] = [];
  const seenPeople = new Set<string>();
  for (const vouch of [...input.vouches].sort(
    (a, b) => (instantMs(b.completedAt) ?? 0) - (instantMs(a.completedAt) ?? 0),
  )) {
    const name = vouch.authorName?.trim();
    if (!name || !vouch.completedAt || seenPeople.has(name.toLowerCase())) {
      continue;
    }
    seenPeople.add(name.toLowerCase());
    people.push({ name, role: vouch.authorRole?.trim() || null });
  }

  const organizations: OrganizationBacker[] = [];
  const seenOrganizations = new Set<string>();
  for (const credit of input.credits) {
    const key = credit.organizationSlug ?? credit.organizationName;
    if (seenOrganizations.has(key)) {
      continue;
    }
    seenOrganizations.add(key);
    organizations.push({
      name: credit.organizationName,
      slug: credit.organizationSlug,
    });
  }

  const newestAt = newestInstant(events.map((event) => event.at));
  return {
    newestAt,
    newestKind: newest?.kind ?? null,
    freshness: newestAt === null ? null : describeAge(newestAt, input.nowMs),
    people,
    organizations,
    events: events
      .slice(0, input.limit ?? DEFAULT_LIMIT)
      .map(({ id, at, label }) => ({ id, at, label })),
  };
}
