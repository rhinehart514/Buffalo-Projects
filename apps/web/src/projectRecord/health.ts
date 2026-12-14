import {
  checkDataSchema,
  measureDataSchema,
  orderDataSchema,
  readingDataSchema,
  type RecordEvent,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";

import { STAGE_ORDER, type Stage } from "./core";
import type { ProjectMeasures } from "./measures";
import { NOT_PRODUCTION, skeletonTracks, USAGE_NAME } from "./skeleton";

// Health (docs/product.md, 12/14): our own score of a Project, private to its
// people and their agents. Each part is a list of checks; every check reads
// only evidence a connected source wrote itself (the caller hands in
// `sourced`) and states a fact, never advice. A part scores the share of its
// checks met, out of the checks a connected source can answer. The formula
// depends on what the project is (made in code, or made and sold off a
// screen) and on its Stage: a part counts toward the score only from the
// Stage where it is expected. One formula for everyone, named by `formula`,
// so a score always says how it was made. Pure, so tests hold it.

/** Changing a threshold or a part makes a new formula: bump this. */
export const HEALTH_FORMULA = "health-1";

export type HealthTrack = "software" | "made";
export type HealthPartId = "shipping" | "production" | "usage" | "revenue";
/** met: full points; partly: half or a share; not-met: none; no-source: not scored. */
export type HealthCheckState = "met" | "partly" | "not-met" | "no-source";

export interface HealthCheck {
  readonly id: string;
  /** What the check asks, in plain words. */
  readonly label: string;
  readonly state: HealthCheckState;
  /** 0 to 1; 0 when no source answers it. */
  readonly earned: number;
  /** What the evidence showed, as a fact; null when no source answers it. */
  readonly fact: string | null;
  /** Kinds of source that answer it, so a screen can say "connect one". */
  readonly fills: readonly SourceKind[];
}

export interface HealthPart {
  readonly id: HealthPartId;
  readonly label: string;
  /** Counts toward the score at this project's Stage. */
  readonly expected: boolean;
  /** 0 to 100 over the checks a source answers; null when none does. */
  readonly score: number | null;
  readonly checks: readonly HealthCheck[];
}

export interface HealthFunding {
  /** Open programs whose stated rules the project's confirmed facts meet. */
  readonly meets: number;
  /** Open programs with a rule its facts don't answer yet. */
  readonly unknown: number;
  /** Programs open on /funding today. */
  readonly open: number;
}

export interface ProjectHealth {
  readonly formula: typeof HEALTH_FORMULA;
  readonly track: HealthTrack;
  readonly stage: Stage;
  /**
   * The mean of the expected parts that scored, 0 to 100; null when none
   * did (an idea, or nothing connected yet).
   */
  readonly score: number | null;
  /** Expected parts that scored, of those expected. */
  readonly scored: number;
  readonly expected: number;
  readonly parts: readonly HealthPart[];
  /**
   * The score at the end of each of the last twelve weeks, oldest first, by
   * the same formula over what had been read by then; null where nothing
   * scored. The last is `score`. readings.ts fills it; projectHealth alone
   * gives only today's.
   */
  readonly weeks: readonly (number | null)[];
  /**
   * The funding programs open to it by its confirmed company facts: shown
   * beside the score, never in it, since the facts are typed by its owners.
   * Null where the caller didn't read them.
   */
  readonly funding: HealthFunding | null;
}

/** The part labels people see. */
export const HEALTH_PART_LABEL: Readonly<Record<HealthPartId, string>> = {
  shipping: "Shipping",
  production: "Production",
  usage: "Usage",
  revenue: "Revenue",
};

/** From which Stage each part counts, per track; absent: never for that track. */
const EXPECTED_FROM: Readonly<
  Record<HealthTrack, Partial<Record<HealthPartId, Stage>>>
> = {
  software: {
    shipping: "building",
    production: "live",
    usage: "live",
    revenue: "paid",
  },
  // Something made or sold off a screen: no deploys to read, and selling is
  // the work, so shipping reads any evidence and revenue counts from Used.
  made: { shipping: "building", usage: "live", revenue: "used" },
};

/** Four weeks: the score reads the last 28 days against the 28 before. */
const SPAN = 28;
const ACTIVE_DAYS_MET = 8;
const ACTIVE_DAYS_PARTLY = 4;

const SHIP_KINDS: Readonly<Record<HealthTrack, readonly SourceKind[]>> = {
  software: ["repo"],
  made: ["store", "business", "device", "payments"],
};
const LIVE_SOURCE_KINDS: readonly SourceKind[] = ["repo", "deploy"];
const USAGE_KINDS: readonly SourceKind[] = [
  "analytics",
  "payments",
  "tool",
  "store",
];
const REVENUE_KINDS: readonly SourceKind[] = ["payments", "store", "business"];
/** Usage counted per day (summed); anything else is a running total. */
const FLOW_NAME = /^(visitors?|people reached)$/iu;

const DAY_MS = 86_400_000;
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
function buffaloDay(instant: number): number {
  return Math.floor(
    Date.parse(`${dayFormat.format(instant)}T00:00:00Z`) / DAY_MS,
  );
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

function check(
  input: Omit<HealthCheck, "earned" | "state"> & { readonly earned: number },
): HealthCheck {
  const earned = Math.max(0, Math.min(1, input.earned));
  return {
    ...input,
    earned,
    state: earned >= 1 ? "met" : earned > 0 ? "partly" : "not-met",
  };
}

function noSource(
  id: string,
  label: string,
  fills: readonly SourceKind[],
): HealthCheck {
  return { id, label, state: "no-source", earned: 0, fact: null, fills };
}

/** Weeks of the last four with at least one marked day. */
function weeksWith(days: readonly number[]): number {
  const last = days.slice(-SPAN);
  return [0, 1, 2, 3].filter((w) =>
    last.slice(w * 7, w * 7 + 7).some((d) => d > 0),
  ).length;
}

/** Steady or rising: the last 28 against the 28 before. */
function slopeEarned(recent: number, before: number): number {
  if (recent <= 0) {
    return 0;
  }
  if (before <= 0 || recent >= before) {
    return 1;
  }
  return recent / before >= 0.5 ? 0.5 : 0;
}

function slopeFact(recent: string, before: string): string {
  return `${recent} in the last 4 weeks, ${before} the 4 weeks before`;
}

export interface HealthInput {
  readonly sources: readonly RecordSource[];
  /** Only events a connected source wrote itself, as readings.ts counts them. */
  readonly sourced: readonly RecordEvent[];
  readonly measures: ProjectMeasures;
  readonly stage: Stage;
  readonly now: Date;
  readonly funding?: HealthFunding | null;
}

export function projectHealth(input: HealthInput): ProjectHealth {
  const { sources, measures, now } = input;
  const tracks = skeletonTracks(sources);
  const track: HealthTrack = tracks.includes("software") ? "software" : "made";
  const has = (kinds: readonly SourceKind[]) =>
    sources.some((s) => kinds.includes(s.kind));
  const sourceOf = new Map(sources.map((s) => [s.id, s]));
  const today = buffaloDay(now.getTime());
  const dayIndex = (at: string) => today - buffaloDay(Date.parse(at));
  const inLast = (at: string, from: number, to: number) => {
    const ago = dayIndex(at);
    return ago >= from && ago < to;
  };
  const past = input.sourced.filter(
    (event) => Date.parse(event.at) <= now.getTime(),
  );

  // Shipping: progress read from its sources, level, consistency and slope.
  const shipping = (): HealthCheck[] => {
    const label = {
      level: "Progress on 8 of the last 28 days",
      steady: "Progress every week of the last 4",
      slope: "Steady or rising against the 4 weeks before",
    };
    const fills = SHIP_KINDS[track];
    if (!has(fills)) {
      return [
        noSource("shipping.level", label.level, fills),
        noSource("shipping.steady", label.steady, fills),
        noSource("shipping.slope", label.slope, fills),
      ];
    }
    const recent = measures.daysWorked;
    const before = sum(measures.days.slice(-2 * SPAN, -SPAN));
    const weeks = weeksWith(measures.days);
    return [
      check({
        id: "shipping.level",
        label: label.level,
        earned:
          recent >= ACTIVE_DAYS_MET
            ? 1
            : recent >= ACTIVE_DAYS_PARTLY
              ? 0.5
              : 0,
        fact: `Progress on ${recent} of the last 28 days`,
        fills,
      }),
      check({
        id: "shipping.steady",
        label: label.steady,
        earned: weeks / 4,
        fact: `Progress in ${weeks} of the last 4 weeks`,
        fills,
      }),
      check({
        id: "shipping.slope",
        label: label.slope,
        earned: slopeEarned(recent, before),
        fact: slopeFact(plural(recent, "day"), plural(before, "day")),
        fills,
      }),
    ];
  };

  // Production: it goes live, regularly, and its site answers.
  const production = (): HealthCheck[] => {
    const label = {
      live: "Went live in the last 4 weeks",
      regular: "Went live in 2 of the last 4 weeks",
      answers: "Its site passes its latest check",
    };
    const liveDays = new Set(
      past
        .filter(
          (e) =>
            (e.kind === "release" ||
              (e.kind === "deploy" && !NOT_PRODUCTION.test(e.title))) &&
            inLast(e.at, 0, SPAN),
        )
        .map((e) => dayIndex(e.at)),
    );
    const liveWeeks = [0, 1, 2, 3].filter((w) =>
      [...liveDays].some((d) => d >= w * 7 && d < w * 7 + 7),
    ).length;
    const out: HealthCheck[] = has(LIVE_SOURCE_KINDS)
      ? [
          check({
            id: "production.live",
            label: label.live,
            earned: liveDays.size > 0 ? 1 : 0,
            fact: liveDays.size
              ? `Went live on ${plural(liveDays.size, "day")} in the last 4 weeks`
              : "Nothing went live in the last 4 weeks",
            fills: LIVE_SOURCE_KINDS,
          }),
          check({
            id: "production.regular",
            label: label.regular,
            earned: liveWeeks >= 2 ? 1 : liveWeeks === 1 ? 0.5 : 0,
            fact: `Went live in ${liveWeeks} of the last 4 weeks`,
            fills: LIVE_SOURCE_KINDS,
          }),
        ]
      : [
          noSource("production.live", label.live, LIVE_SOURCE_KINDS),
          noSource("production.regular", label.regular, LIVE_SOURCE_KINDS),
        ];
    const siteCheck = past
      .filter(
        (e) =>
          e.kind === "check" &&
          sourceOf.get(e.sourceId ?? "")?.kind === "site" &&
          checkDataSchema.safeParse(e.data).data?.simulated === false,
      )
      .sort((a, b) => a.at.localeCompare(b.at))
      .at(-1);
    const result = siteCheck
      ? checkDataSchema.safeParse(siteCheck.data).data?.result
      : undefined;
    out.push(
      !has(["site"])
        ? noSource("production.answers", label.answers, ["site"])
        : check({
            id: "production.answers",
            label: label.answers,
            earned: result === "pass" ? 1 : result === "warn" ? 0.5 : 0,
            fact: result
              ? `Its latest check ${result === "pass" ? "passed" : result === "warn" ? "warned" : "failed"}`
              : "No check of its site has been read",
            fills: ["site"],
          }),
    );
    return out;
  };

  // Usage: people counted, every week, holding or growing.
  const usage = (): HealthCheck[] => {
    const label = {
      level: "People counted in the last 4 weeks",
      steady: "People counted every week of the last 4",
      slope: "Holding or growing against the 4 weeks before",
    };
    const readings = past.flatMap((e) => {
      const data =
        e.kind === "measure"
          ? measureDataSchema.safeParse(e.data).data
          : e.kind === "reading"
            ? readingDataSchema.safeParse(e.data).data
            : undefined;
      return data && USAGE_NAME.test(data.name)
        ? [{ name: data.name.toLowerCase(), value: data.value, at: e.at }]
        : [];
    });
    if (!has(USAGE_KINDS) && readings.length === 0) {
      return [
        noSource("usage.level", label.level, USAGE_KINDS),
        noSource("usage.steady", label.steady, USAGE_KINDS),
        noSource("usage.slope", label.slope, USAGE_KINDS),
      ];
    }
    const flows = readings.filter((r) => FLOW_NAME.test(r.name));
    const stocks = readings.filter((r) => !FLOW_NAME.test(r.name));
    // People reached per day add up; a running total reads its latest value.
    const useFlow = flows.length > 0;
    const unit = useFlow ? "person" : (stocks[0]?.name ?? "person");
    const one = unit.replace(/s$/u, "");
    let recent: number;
    let before: number;
    let days: number[];
    if (useFlow) {
      recent = sum(
        flows.filter((r) => inLast(r.at, 0, SPAN)).map((r) => r.value),
      );
      before = sum(
        flows.filter((r) => inLast(r.at, SPAN, 2 * SPAN)).map((r) => r.value),
      );
      days = Array.from({ length: SPAN }, (_, i) =>
        sum(
          flows
            .filter((r) => dayIndex(r.at) === SPAN - 1 - i)
            .map((r) => r.value),
        ),
      );
    } else {
      const sorted = [...stocks].sort((a, b) => a.at.localeCompare(b.at));
      // The latest total now, against the latest one four weeks ago.
      recent = sorted.filter((r) => inLast(r.at, 0, SPAN)).at(-1)?.value ?? 0;
      before = sorted.filter((r) => dayIndex(r.at) >= SPAN).at(-1)?.value ?? 0;
      days = Array.from({ length: SPAN }, (_, i) =>
        sorted.some((r) => dayIndex(r.at) === SPAN - 1 - i && r.value > 0)
          ? 1
          : 0,
      );
    }
    const weeks = weeksWith(days);
    const recentWords = useFlow
      ? `${plural(recent, "person", "people")} reached`
      : plural(recent, one);
    const beforeWords = useFlow
      ? plural(before, "person", "people")
      : plural(before, one);
    return [
      check({
        id: "usage.level",
        label: label.level,
        earned: recent > 0 ? 1 : 0,
        fact:
          recent <= 0
            ? "No one counted in the last 4 weeks"
            : useFlow
              ? `${recentWords} in the last 4 weeks`
              : `${recentWords} now`,
        fills: USAGE_KINDS,
      }),
      check({
        id: "usage.steady",
        label: label.steady,
        earned: weeks / 4,
        fact: `People counted in ${weeks} of the last 4 weeks`,
        fills: USAGE_KINDS,
      }),
      check({
        id: "usage.slope",
        label: label.slope,
        earned: slopeEarned(recent, before),
        fact: slopeFact(recentWords, beforeWords),
        fills: USAGE_KINDS,
      }),
    ];
  };

  // Revenue: live payments, every week, holding or growing.
  const revenue = (): HealthCheck[] => {
    const label = {
      level: "A live payment in the last 4 weeks",
      steady: "Payments in 2 of the last 4 weeks",
      slope: "Holding or growing against the 4 weeks before",
    };
    if (!has(REVENUE_KINDS)) {
      return [
        noSource("revenue.level", label.level, REVENUE_KINDS),
        noSource("revenue.steady", label.steady, REVENUE_KINDS),
        noSource("revenue.slope", label.slope, REVENUE_KINDS),
      ];
    }
    const orders = past.flatMap((e) => {
      const data =
        e.kind === "order" ? orderDataSchema.safeParse(e.data).data : undefined;
      return data?.live && data.amount > 0 ? [{ ...data, at: e.at }] : [];
    });
    const currencies = new Set(orders.map((o) => o.currency));
    // One currency adds up as money; mixed currencies count payments.
    const asMoney = currencies.size === 1;
    const currency = [...currencies][0] ?? "USD";
    const total = (from: number, to: number) => {
      const some = orders.filter((o) => inLast(o.at, from, to));
      return asMoney ? sum(some.map((o) => o.amount)) : some.length;
    };
    const words = (n: number) =>
      asMoney
        ? new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            maximumFractionDigits: 0,
          }).format(n)
        : plural(n, "payment");
    const recent = total(0, SPAN);
    const before = total(SPAN, 2 * SPAN);
    const weeks = [0, 1, 2, 3].filter((w) =>
      orders.some((o) => inLast(o.at, w * 7, w * 7 + 7)),
    ).length;
    return [
      check({
        id: "revenue.level",
        label: label.level,
        earned: recent > 0 ? 1 : 0,
        fact:
          recent > 0
            ? `${words(recent)} in the last 4 weeks`
            : "No live payment in the last 4 weeks",
        fills: REVENUE_KINDS,
      }),
      check({
        id: "revenue.steady",
        label: label.steady,
        earned: weeks >= 2 ? 1 : weeks === 1 ? 0.5 : 0,
        fact: `Payments in ${weeks} of the last 4 weeks`,
        fills: REVENUE_KINDS,
      }),
      check({
        id: "revenue.slope",
        label: label.slope,
        earned: slopeEarned(recent, before),
        fact: slopeFact(words(recent), words(before)),
        fills: REVENUE_KINDS,
      }),
    ];
  };

  const build: Record<HealthPartId, () => HealthCheck[]> = {
    shipping,
    production,
    usage,
    revenue,
  };
  const stageAt = STAGE_ORDER.indexOf(input.stage);
  const parts = (Object.keys(build) as HealthPartId[]).flatMap((id) => {
    const from = EXPECTED_FROM[track][id];
    if (!from) {
      return [];
    }
    const checks = build[id]();
    const answered = checks.filter((c) => c.state !== "no-source");
    return [
      {
        id,
        label: HEALTH_PART_LABEL[id],
        expected: stageAt >= STAGE_ORDER.indexOf(from),
        score: answered.length
          ? Math.round(
              (100 * sum(answered.map((c) => c.earned))) / answered.length,
            )
          : null,
        checks,
      } satisfies HealthPart,
    ];
  });
  const expected = parts.filter((p) => p.expected);
  const scored = expected.filter((p) => p.score !== null);
  const score = scored.length
    ? Math.round(sum(scored.map((p) => p.score!)) / scored.length)
    : null;
  return {
    formula: HEALTH_FORMULA,
    track,
    stage: input.stage,
    score,
    scored: scored.length,
    expected: expected.length,
    parts,
    weeks: [score],
    funding: input.funding ?? null,
  };
}
