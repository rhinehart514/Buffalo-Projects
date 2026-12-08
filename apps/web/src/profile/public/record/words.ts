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

/** The badge a README shows for a public project, linking to its page. */
export function badgeMarkdown(siteUrl: string, path: string): string {
  return `[![Stage](${siteUrl}${path}/badge.svg)](${siteUrl}${path})`;
}
