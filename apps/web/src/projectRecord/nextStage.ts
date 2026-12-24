import {
  checkDataSchema,
  measureDataSchema,
  orderDataSchema,
  recordStageSchema,
  sourceKindSchema,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type RecordStage,
  type SourceKind,
} from "@buffalo/schema";

// What moves a project's Stage, and what stands between it and the next one.
// Pure and free of server imports, so the record (core.ts) and the Projects
// board both read it.

/** Stages in the order a project moves through them. */
export const STAGE_ORDER = recordStageSchema.options;

/**
 * Sources read from an outside service whose releases are people taking
 * part, not something shipped: a video, post or episode out, an event
 * hosted, a product listed, a campaign funded. They count toward Used, never
 * Live; Live stays a deploy, a site that answers, or a version you publish
 * (docs/product.md, 12/15). Stage, readings, the skeleton and health all ask this.
 */
export const AUDIENCE_KINDS: ReadonlySet<SourceKind> = new Set([
  "channel",
  "events",
  "campaign",
  "store",
]);

/** What a source's own release or deploy counts toward: Used for an audience, else Live. */
export function releaseCounts(
  event: Pick<RecordEvent, "kind">,
  source: Pick<RecordSource, "kind"> | null | undefined,
): "live" | "used" | null {
  if (event.kind === "deploy") {
    return "live";
  }
  if (event.kind !== "release") {
    return null;
  }
  return source && AUDIENCE_KINDS.has(source.kind) ? "used" : "live";
}

/** One kind of evidence that raises a project to a Stage. */
interface StageRule {
  readonly to: RecordStage;
  /** The kinds of source whose own reader writes it, and what is read from each. */
  readonly from: Partial<Record<SourceKind, string>>;
  /** The evidence as a step still open; null when no reader writes it today. */
  readonly shows: string | null;
  readonly counts: (
    event: RecordEvent,
    source: RecordSource | undefined,
    sources: readonly RecordSource[],
  ) => boolean;
}

/**
 * Every piece of evidence Stage counts. `stageFrom` (core.ts) reads events
 * with it and `nextStageOf` names what is left from it, so what a person is
 * asked for is always what moves the project.
 */
export const STAGE_RULES: readonly StageRule[] = [
  {
    // A commit read from the repository raises it; a repository merely
    // attached says nothing about whether anyone is working on it.
    to: "building",
    from: { repo: "a commit" },
    shows: "a commit is read from its repo",
    counts: (event) => event.kind === "commit",
  },
  {
    // A real check that passed against an attached site: it answers in public.
    to: "live",
    from: { site: "a page that answers" },
    shows: "the site passes a real check",
    counts: (event, _source, sources) => {
      if (event.kind !== "check" || !sources.some((s) => s.kind === "site")) {
        return false;
      }
      const check = checkDataSchema.safeParse(event.data).data;
      return check?.result === "pass" && !check.simulated;
    },
  },
  {
    to: "live",
    from: { repo: "a release", package: "a release" },
    shows: "a deploy or release is read",
    counts: (event, source) => releaseCounts(event, source) === "live",
  },
  {
    to: "live",
    from: {},
    shows: null,
    counts: (event) => event.kind === "reading",
  },
  {
    to: "used",
    from: { payments: "a customer" },
    shows: "a count of users, customers or installs",
    counts: (event) => {
      const data =
        event.kind === "measure"
          ? measureDataSchema.safeParse(event.data).data
          : undefined;
      return (
        data !== undefined &&
        /^(users?|customers?|installs?|units in field)$/iu.test(data.name) &&
        data.value > 0
      );
    },
  },
  {
    to: "used",
    from: {
      store: "a product listed",
      channel: "a video, post or episode",
      events: "an event hosted",
      campaign: "a funded campaign",
    },
    shows:
      "a video, episode, event, listing or funded campaign read from its own page",
    counts: (event, source) => releaseCounts(event, source) === "used",
  },
  {
    to: "paid",
    from: { payments: "a live payment" },
    shows: "a live payment",
    counts: (event) => {
      const data =
        event.kind === "order"
          ? orderDataSchema.safeParse(event.data).data
          : undefined;
      return data !== undefined && data.live && data.amount > 0;
    },
  },
];

export interface NextStageItem {
  readonly label: string;
  readonly done: boolean;
  /** On a step a linked source settles: every kind of source that does. */
  readonly kinds?: readonly SourceKind[];
}

export interface NextStage {
  readonly to: RecordStage;
  readonly items: readonly NextStageItem[];
}

/** The kinds whose own reader writes evidence for these rules. */
function kindsOf(rules: readonly StageRule[]): SourceKind[] {
  return sourceKindSchema.options.filter((kind) =>
    rules.some((rule) => rule.from[kind]),
  );
}

/** What is first read from a source of this kind. */
function firstReadOf(kind: SourceKind): string | undefined {
  return STAGE_RULES.find((rule) => rule.from[kind])?.from[kind];
}

const said = (rules: readonly StageRule[]): string =>
  rules.flatMap((rule) => (rule.shows ? [rule.shows] : [])).join(", or ");

const sentence = (words: string): string =>
  `${words.charAt(0).toUpperCase()}${words.slice(1)}`;

/** The evidence left for one Stage, as one open step. */
function evidenceStep(rules: readonly StageRule[]): NextStageItem {
  return { label: sentence(said(rules)), done: false };
}

/** What moves a project to a Stage, as its page lists it; an Idea needs none. */
export function stageProof(stage: RecordStage): string | null {
  const words = said(STAGE_RULES.filter((rule) => rule.to === stage));
  return words ? sentence(words) : null;
}

/**
 * The finish line for the next stage: exactly the evidence `stageFrom` counts,
 * nothing a person types. Stage moves on what a source shows, so the list
 * never asks for prose it would not count.
 */
export function nextStageOf(
  project: Pick<RecordProject, "status">,
  stage: RecordStage,
  sources: readonly Pick<RecordSource, "kind">[],
): NextStage | null {
  const to = STAGE_ORDER[STAGE_ORDER.indexOf(stage) + 1];
  if (project.status !== "active" || !to) {
    return null;
  }
  const rules = STAGE_RULES.filter((rule) => rule.to === to);
  if (stage === "idea") {
    // Any evidence moves an Idea, some of it past Building, so any place the
    // work shows up is the step: a hot sauce has a shop, not a repo.
    const kinds = kindsOf(STAGE_RULES);
    const linked = kinds.filter((kind) => sources.some((s) => s.kind === kind));
    return {
      to,
      items: [
        {
          label:
            "A place the work shows up linked, such as a site, shop, channel or repo",
          done: linked.length > 0,
          kinds,
        },
        {
          label: linked.length
            ? `Read from it: ${linked.map(firstReadOf).join(" or ")}`
            : "Something read from it",
          done: false,
        },
      ],
    };
  }
  if (stage === "building") {
    // A repo is what made it Building; a new kind of source is the step.
    const had = kindsOf(STAGE_RULES.filter((rule) => rule.to === stage));
    const kinds = kindsOf(rules).filter((kind) => !had.includes(kind));
    return {
      to,
      items: [
        {
          label: `A ${kinds.join(" or ")} linked`,
          done: sources.some((source) => kinds.includes(source.kind)),
          kinds,
        },
        evidenceStep(rules),
      ],
    };
  }
  return { to, items: [evidenceStep(rules)] };
}
