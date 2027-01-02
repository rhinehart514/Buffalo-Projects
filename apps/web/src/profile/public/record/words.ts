import {
  recordStageSchema,
  STAGE_WORD,
  type RecordStage,
  type SourceKind,
} from "@buffalo/schema";

import type { TelemetryTone } from "@/components/ui/StatusWord";
import { kindWord } from "@/profile/marks";

/** Stage as a word, in its tone: blue only once it is live. */
export const STAGE: Readonly<
  Record<RecordStage, { readonly word: string; readonly tone: TelemetryTone }>
> = {
  idea: { word: STAGE_WORD.idea, tone: "idle" },
  building: { word: STAGE_WORD.building, tone: "building" },
  live: { word: STAGE_WORD.live, tone: "live" },
  used: { word: STAGE_WORD.used, tone: "live" },
  paid: { word: STAGE_WORD.paid, tone: "live" },
};

/** Stages in the order a project moves through them. */
export const STAGE_ORDER = recordStageSchema.options;

/** Where a line or fact came from, as its reader may know it. */
export function saidBy(said: {
  readonly source: Parameters<typeof sourceWord>[0];
  readonly sourceHidden?: boolean;
}): string {
  return said.sourceHidden
    ? "From a source that isn’t shown"
    : sourceWord(said.source);
}

/** "github.com/ada/puck": where a line came from, short enough to read. */
export function sourceWord(
  source: { readonly kind: SourceKind; readonly label: string } | null,
): string {
  if (!source) {
    return "Added by hand";
  }
  return source.label || kindWord(source.kind);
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
