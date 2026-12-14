import type { CommitAgent, SourceKind } from "@buffalo/schema";

import type { BrandMarkName } from "@/components/patterns/Instrument";

/*
 * Which mark stands for each kind of source and each agent on the signed-in
 * pages (Projects, Sources, Agents), so every page draws a source the same
 * way. A kind read through one service carries that service's logo; a kind
 * with no single service carries the product glyph.
 */

export interface Marked {
  readonly name: BrandMarkName;
  readonly label: string;
}

const KIND: Readonly<Record<SourceKind, Marked>> = {
  repo: { name: "github", label: "GitHub" },
  deploy: { name: "source", label: "Deploys" },
  site: { name: "site", label: "a site" },
  device: { name: "source", label: "a device" },
  store: { name: "source", label: "a store" },
  business: { name: "source", label: "business records" },
  doc: { name: "source", label: "a document" },
  tool: { name: "source", label: "a tool" },
  payments: { name: "stripe", label: "Stripe" },
  analytics: { name: "plausible", label: "Plausible" },
};

/** The mark for a kind of source: GitHub, a site, Stripe, Plausible. */
export function kindMark(kind: SourceKind): Marked {
  return KIND[kind];
}

/** One mark per service among these kinds, in the order given. */
export function kindMarks(kinds: readonly SourceKind[]): readonly Marked[] {
  const seen = new Set<string>();
  return kinds.flatMap((kind) => {
    const mark = KIND[kind];
    if (seen.has(mark.name)) {
      return [];
    }
    seen.add(mark.name);
    return [mark];
  });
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
export const FILLS_PROGRESS: readonly Marked[] = kindMarks(["repo", "site"]);

/** What reports agent help: saved work in a repository. */
export const FILLS_SAVED: readonly Marked[] = kindMarks(["repo"]);

/** One line for a cell, where the marks already name each source. */
export const FILLS_WORDS = {
  live: "From releases or deploys",
  progress: "From GitHub or a site",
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
