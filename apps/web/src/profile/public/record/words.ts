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

const SOURCE_WORD: Readonly<Record<SourceKind, string>> = {
  repo: "GitHub",
  deploy: "Deploys",
  site: "Site",
  device: "Device",
  store: "Store",
  business: "Business",
  doc: "Doc",
  tool: "Tool",
  payments: "Payments",
  analytics: "Visitors",
  channel: "Channel",
  package: "Package",
  events: "Events hosted",
  campaign: "Campaign",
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
