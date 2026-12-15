import {
  checkDataSchema,
  measureDataSchema,
  orderDataSchema,
  readingDataSchema,
  type EventKind,
  type RecordEvent,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";

import { releaseCounts, sourceStandsBehind } from "./core";

// Skeleton slots (docs/product.md, 12/14): the places a project's evidence
// lands, each filled only by something a connected source wrote itself. A
// slot never says what to build or do next; an empty one names only the kind
// of source whose evidence would fill it. Pure, so tests hold it.

/** Something made in code, or something made or sold off a screen. */
export type SkeletonTrack = "software" | "made";

export type SlotId =
  | "commits"
  | "answers"
  | "live"
  | "counted"
  | "sold"
  | "shop";

export interface SkeletonSlot {
  readonly id: SlotId;
  /** What fills it, in plain words: a fact, never a step to take. */
  readonly label: string;
  readonly filled: boolean;
  /** The earliest evidence that filled it; null while empty. */
  readonly evidence: {
    readonly kind: EventKind;
    readonly title: string;
    readonly at: string;
    readonly sourceKind: SourceKind;
  } | null;
  /** Kinds of source whose evidence fills it, so a screen can say "connect one". */
  readonly fills: readonly SourceKind[];
}

export interface SkeletonTrackSlots {
  readonly track: SkeletonTrack;
  readonly slots: readonly SkeletonSlot[];
}

/** Measures that count people using the thing; stars and issues don't. */
export const USAGE_NAME =
  /^(users?|customers?|installs?|units in field|visitors?|people reached)$/iu;
/** A deploy stored before 12/14 may be a preview: progress, not going live. */
export const NOT_PRODUCTION = /\b(preview|staging|development|dev|test)\b/iu;

interface SlotRule {
  readonly label: string;
  readonly fills: readonly SourceKind[];
  readonly matches: (event: RecordEvent, source: RecordSource) => boolean;
}

const RULES: Readonly<Record<SlotId, SlotRule>> = {
  commits: {
    label: "Commits read from a repo",
    fills: ["repo"],
    matches: (event, source) =>
      event.kind === "commit" && source.kind === "repo",
  },
  answers: {
    label: "The site answers a check",
    fills: ["site"],
    matches: (event, source) => {
      if (event.kind !== "check" || source.kind !== "site") {
        return false;
      }
      const check = checkDataSchema.safeParse(event.data).data;
      return check?.result === "pass" && !check.simulated;
    },
  },
  live: {
    label: "Went live",
    fills: ["deploy", "repo"],
    // A video, an event hosted or a listing is people taking part, not going live.
    matches: (event, source) =>
      releaseCounts(event, source) === "live" &&
      !(event.kind === "deploy" && NOT_PRODUCTION.test(event.title)),
  },
  counted: {
    label: "People counted",
    fills: ["tool", "store", "site"],
    matches: (event) => {
      const data =
        event.kind === "measure"
          ? measureDataSchema.safeParse(event.data).data
          : event.kind === "reading"
            ? readingDataSchema.safeParse(event.data).data
            : undefined;
      return Boolean(data && USAGE_NAME.test(data.name) && data.value > 0);
    },
  },
  sold: {
    label: "A first sale",
    fills: ["store", "business"],
    matches: (event) => {
      if (event.kind !== "order") {
        return false;
      }
      const order = orderDataSchema.safeParse(event.data).data;
      return Boolean(order?.live && order.amount > 0);
    },
  },
  shop: {
    label: "A store or business read",
    fills: ["store", "business"],
    matches: (_event, source) =>
      source.kind === "store" || source.kind === "business",
  },
};

const TRACK_SLOTS: Readonly<Record<SkeletonTrack, readonly SlotId[]>> = {
  software: ["commits", "answers", "live", "counted", "sold"],
  made: ["shop", "sold", "counted"],
};

const SOFTWARE_KINDS: ReadonlySet<SourceKind> = new Set([
  "repo",
  "deploy",
  "site",
  "doc",
  "tool",
]);
const MADE_KINDS: ReadonlySet<SourceKind> = new Set([
  "store",
  "business",
  "device",
]);

/**
 * Which tracks a project shows, from the kinds of source it connected: none
 * connected yet, both, since nothing says which it is.
 */
export function skeletonTracks(
  sources: readonly Pick<RecordSource, "kind">[],
): readonly SkeletonTrack[] {
  const software = sources.some((s) => SOFTWARE_KINDS.has(s.kind));
  const made = sources.some((s) => MADE_KINDS.has(s.kind));
  if (software === made) {
    return ["software", "made"];
  }
  return software ? ["software"] : ["made"];
}

/** A project's skeleton: each slot filled only by evidence a source wrote itself. */
export function skeletonOf(
  sources: readonly RecordSource[],
  events: readonly RecordEvent[],
): readonly SkeletonTrackSlots[] {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const earliest = new Map<SlotId, SkeletonSlot["evidence"]>();
  const seen = new Set<string>();
  const ordered = [...events].sort((a, b) => a.at.localeCompare(b.at));
  for (const event of ordered) {
    if (seen.has(event.id)) {
      continue;
    }
    seen.add(event.id);
    const source = byId.get(event.sourceId ?? "") ?? null;
    if (!source || sourceStandsBehind(event, source) === null) {
      continue;
    }
    for (const id of Object.keys(RULES) as SlotId[]) {
      if (!earliest.has(id) && RULES[id].matches(event, source)) {
        earliest.set(id, {
          kind: event.kind,
          title: event.title,
          at: event.at,
          sourceKind: source.kind,
        });
      }
    }
  }
  return skeletonTracks(sources).map((track) => ({
    track,
    slots: TRACK_SLOTS[track].map((id) => {
      const evidence = earliest.get(id) ?? null;
      return {
        id,
        label: RULES[id].label,
        filled: evidence !== null,
        evidence,
        fills: RULES[id].fills,
      };
    }),
  }));
}

/** The event kinds any slot reads: older evidence is fetched by these. */
export const SKELETON_KINDS: readonly EventKind[] = [
  "commit",
  "check",
  "deploy",
  "release",
  "measure",
  "reading",
  "order",
];
