import {
  commitAgentSchema,
  type CommitAgent,
  type SourceKind,
} from "@buffalo/schema";

import type { BrandMarkName, Marked } from "@/components/patterns/Instrument";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * Which mark stands for each kind of source and each agent on the signed-in
 * pages (Projects, Sources, Agents), so every page draws a source the same
 * way. A kind read through one service carries that service's logo; a kind
 * with no single service carries the product glyph.
 */

export type { Marked };

/** Its mark, whose label reads in a sentence, and its word standing alone. */
const KIND: Readonly<
  Record<SourceKind, { readonly mark: Marked; readonly word: string }>
> = {
  repo: { mark: { name: "github", label: "GitHub" }, word: "GitHub" },
  deploy: { mark: { name: "source", label: "Deploys" }, word: "Deploys" },
  site: { mark: { name: "site", label: "a site" }, word: "Site" },
  device: { mark: { name: "source", label: "a device" }, word: "Device" },
  store: { mark: { name: "source", label: "a store" }, word: "Store" },
  business: {
    mark: { name: "source", label: "business records" },
    word: "Business",
  },
  doc: { mark: { name: "source", label: "a document" }, word: "Doc" },
  tool: { mark: { name: "source", label: "a tool" }, word: "Tool" },
  payments: { mark: { name: "stripe", label: "Stripe" }, word: "Payments" },
  analytics: {
    mark: { name: "plausible", label: "Plausible" },
    word: "Visitors",
  },
  channel: { mark: { name: "source", label: "a channel" }, word: "Channel" },
  package: { mark: { name: "source", label: "a package" }, word: "Package" },
  events: {
    mark: { name: "source", label: "events hosted" },
    word: "Events hosted",
  },
  campaign: { mark: { name: "source", label: "a campaign" }, word: "Campaign" },
};

const SQUARE: Marked = { name: "square", label: "Square" };

/** The mark for a kind of source: GitHub, a site, Stripe, Plausible. */
export function kindMark(kind: SourceKind): Marked {
  return KIND[kind].mark;
}

/** The mark for one source: its service's own where a kind has two. */
export function sourceMark(source: {
  readonly kind: SourceKind;
  readonly label: string;
}): Marked {
  return source.kind === "payments" && source.label === SQUARE.label
    ? SQUARE
    : kindMark(source.kind);
}

type Read = Pick<ProjectReadings, "connected" | "square">;

/** The mark for a kind of source on a project whose readings these are. */
export function readMark(kind: SourceKind, r: Pick<Read, "square">): Marked {
  if (kind !== "payments" || !r.square) {
    return kindMark(kind);
  }
  return r.square === "only"
    ? SQUARE
    : { name: "source", label: "Stripe and Square" };
}

/** One mark per service read by these projects, in the order connected. */
export function readMarks(...read: readonly Read[]): readonly Marked[] {
  return oneEach(
    read.flatMap((r) =>
      r.connected.flatMap((kind) =>
        kind === "payments" && r.square === "beside"
          ? [kindMark(kind), SQUARE]
          : [readMark(kind, r)],
      ),
    ),
  );
}

/** One mark per service among these sources, in the order given. */
export function sourceMarks(
  sources: readonly Parameters<typeof sourceMark>[0][],
): readonly Marked[] {
  return oneEach(sources.map(sourceMark));
}

/** A kind of source standing alone: "GitHub", "Site", "Payments". */
export function kindWord(kind: SourceKind): string {
  return KIND[kind].word;
}

/** One mark per service among these kinds, in the order given. */
export function kindMarks(kinds: readonly SourceKind[]): readonly Marked[] {
  return oneEach(kinds.map(kindMark));
}

function oneEach(marks: readonly Marked[]): readonly Marked[] {
  const seen = new Set<string>();
  return marks.filter(({ name }) => !seen.has(name) && seen.add(name));
}

/** The sources that can fill a project's charts, for an empty slot. */
export const FILLS_PROJECT: readonly Marked[] = kindMarks([
  "repo",
  "site",
  "payments",
  "analytics",
]);

/** What reports going live: GitHub releases, or deploys GitHub hears of. */
export const FILLS_LIVE: readonly Marked[] = [
  { name: "github", label: "GitHub releases" },
  { name: "vercel", label: "Vercel" },
  { name: "netlify", label: "Netlify" },
];

/** What reports progress (days worked, pace, sessions, when, quiet). */
export const FILLS_PROGRESS: readonly Marked[] = kindMarks([
  "repo",
  "payments",
  "store",
]);

/** What reports agent help: saved work in a repository. */
export const FILLS_SAVED: readonly Marked[] = kindMarks(["repo"]);

/** One line for a cell, where the marks already name each source. */
export const FILLS_WORDS = {
  live: "From releases or deploys",
  progress: "From GitHub, Stripe or a store",
  saved: "From GitHub",
} as const;

/** "GitHub", "GitHub and Stripe", "GitHub, a site and Stripe". */
export function markWords(marks: readonly Marked[]): string {
  const words = marks.map((mark) => mark.label);
  return words.length > 1
    ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
    : (words[0] ?? "your sources");
}

const AGENT: Readonly<Partial<Record<CommitAgent, BrandMarkName>>> = {
  Claude: "claude",
  Cursor: "cursor",
  Copilot: "copilot",
  Gemini: "gemini",
  Windsurf: "windsurf",
  Cline: "cline",
};

/**
 * An agent's own logo where Simple Icons carries it; the agent glyph
 * otherwise (ChatGPT and Codex until OpenAI grants use of its mark).
 */
export function agentMark(agent: CommitAgent): Marked {
  return { name: AGENT[agent] ?? "agent", label: agent };
}

/**
 * The agent a connected agent's name says it is ("Claude", "Cursor on my
 * laptop"), or null when the name says none: its family, for its mark.
 */
export function agentFamilyOf(name: string): CommitAgent | null {
  const words = name.toLowerCase();
  return (
    commitAgentSchema.options.find((agent) =>
      words.includes(agent.toLowerCase()),
    ) ?? null
  );
}

/** The mark for a connected agent by its name; the robot when it names none. */
export function agentMarkOf(name: string): Marked {
  const family = agentFamilyOf(name);
  return family
    ? { ...agentMark(family), label: name }
    : { name: "agent", label: name };
}
