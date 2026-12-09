import type { RecordStage, SourceKind } from "@buffalo/schema";

import type { TelemetryTone } from "@/components/ui/StatusWord";

/** Stage as a word, in its tone: blue only once it is live. */
export const STAGE: Readonly<
  Record<RecordStage, { readonly word: string; readonly tone: TelemetryTone }>
> = {
  idea: { word: "Idea", tone: "idle" },
  building: { word: "Building", tone: "building" },
  live: { word: "Live", tone: "live" },
  used: { word: "Used", tone: "live" },
  paid: { word: "Paid", tone: "live" },
};

/** Stages in the order a project moves through them. */
export const STAGE_ORDER: readonly RecordStage[] = [
  "idea",
  "building",
  "live",
  "used",
  "paid",
];

/** A section of projects at one Stage. */
export const STAGE_SECTION: Readonly<
  Record<RecordStage, { readonly title: string; readonly note: string }>
> = {
  idea: { title: "Ideas", note: "Named, nothing read yet." },
  building: { title: "Building", note: "Commits in the repository." },
  live: { title: "Live", note: "A release, a deploy or a site that answers." },
  used: { title: "Used", note: "People using it, per its own numbers." },
  paid: { title: "Paid", note: "Paying customers, per its own source." },
};

/** Group anything with a Stage into sections, in Stage order, empty ones dropped. */
export function byStage<T extends { readonly stage: RecordStage }>(
  items: readonly T[],
): readonly { readonly stage: RecordStage; readonly items: readonly T[] }[] {
  return STAGE_ORDER.map((stage) => ({
    stage,
    items: items.filter((item) => item.stage === stage),
  })).filter((section) => section.items.length > 0);
}

const SOURCE_WORD: Readonly<Record<SourceKind, string>> = {
  repo: "GitHub",
  deploy: "Deploys",
  site: "Site",
  device: "Device",
  store: "Store",
  business: "Business",
  doc: "Doc",
  tool: "Tool",
};

/** "github.com/ada/puck": where a line came from, short enough to read. */
export function sourceWord(
  source: { readonly kind: SourceKind; readonly label: string } | null,
): string {
  if (!source) {
    return "Added by hand";
  }
  return source.label || SOURCE_WORD[source.kind];
}

/**
 * A fact's name for people. Sources write machine keys ("commits30d",
 * "pushed"); the page says what each one is.
 */
const FACT_LABEL = {
  commits30d: "Commits, 30 days",
  description: "About",
  homepage: "Website",
  pushed: "Last push",
  site: "Site",
  topics: "Topics",
  npm: "npm",
  language: "Language",
  license: "License",
  stars: "GitHub stars",
  forks: "Forks",
  issues: "Open issues",
  release: "Latest release",
  deploy: "Deploy",
} as const satisfies Record<string, string>;

function knownFact(name: string): name is keyof typeof FACT_LABEL {
  return Object.hasOwn(FACT_LABEL, name);
}

export function factLabel(name: string): string {
  if (knownFact(name)) {
    return FACT_LABEL[name];
  }
  // Anything a person already named ("GitHub stars") reads as written.
  if (name.includes(" ")) {
    return name;
  }
  const words = name
    .replace(/([a-z])([A-Z0-9])/gu, "$1 $2")
    .replace(/[-_]+/gu, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The one next thing for a project at its Stage: what would move it, and
 * the step the owner can take for that. Stage moves only on evidence read,
 * so each step names evidence, never a form to fill.
 */
export interface NextStep {
  /** "Used next: someone other than you opening it." */
  readonly line: string;
  /** What the owner does about it, in place on the project's page. */
  readonly act: "add-source" | "share" | "agent" | null;
}

export const NEXT_STEP: Readonly<Record<RecordStage, NextStep>> = {
  idea: {
    line: "Building next: a repository with commits. Paste it on Your projects and it’s read right away.",
    act: "add-source",
  },
  building: {
    line: "Live next: a production deploy GitHub reports, or a site that answers. Ship it and the nightly read picks it up.",
    act: null,
  },
  live: {
    line: "Used next: someone other than you opening it. Make a link and send it to one person who would use it.",
    act: "share",
  },
  used: {
    line: "Paid next: revenue from a source. Connect your agent so it records what your payments show.",
    act: "agent",
  },
  paid: {
    line: "Paid is the last Stage. Connect your agent so every release and number keeps landing here.",
    act: "agent",
  },
};
