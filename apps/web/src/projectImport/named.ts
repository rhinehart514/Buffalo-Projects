// Something a person is making that has no page we can read: an idea with no
// address yet, or a shop whose page won't let us in. The person is its only
// source, so it says only what they typed. Pure and client-safe.

import type { ImportedProject } from "./github";
import { normalizeAddress } from "./linkAddress";
import { LINKED_OWNER } from "./model";

export interface NamedInput {
  readonly name: string;
  /** One line in their own words: what it is, or what it will be. */
  readonly line?: string | undefined;
  /** Where it lives, if it lives anywhere yet. Never read. */
  readonly address?: string | undefined;
}

/** The id a named project is kept under: its name, in the characters an id allows. */
export function namedId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return `${LINKED_OWNER}/named-${slug || "untitled"}`;
}

export function namedProject(input: NamedInput, now: Date): ImportedProject {
  const url = input.address ? normalizeAddress(input.address) : null;
  const line = input.line?.trim();
  return {
    fullName: namedId(input.name),
    name: input.name.trim().slice(0, 120),
    owner: LINKED_OWNER,
    ownerIsOrg: false,
    private: false,
    description: line ? line.slice(0, 500) : null,
    topics: [],
    languages: [],
    liveUrl: url ? url.href.slice(0, 500) : null,
    liveUrlSource: url ? "homepage" : null,
    liveStatus: null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    pictureUrl: null,
    lastCommit: null,
    pushedAt: now.toISOString(),
    commits30d: 0,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 0,
    commitsByDay: [],
    people: [],
    agents: [],
    // An idea hasn't started; something with a place to find it has.
    stage: url ? "live" : "quiet",
    findings: [],
  };
}
