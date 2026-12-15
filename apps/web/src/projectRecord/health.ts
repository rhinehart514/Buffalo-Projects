import {
  checkDataSchema,
  measureDataSchema,
  orderDataSchema,
  readingDataSchema,
  type RecordEvent,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";

import { OUTSIDE_KINDS, releaseCounts, STAGE_ORDER, type Stage } from "./core";
import { QUIET_DAYS, type ProjectMeasures } from "./measures";
import { NOT_PRODUCTION, USAGE_NAME } from "./skeleton";

import { counted } from "@/lib/counted";

// Health (docs/product.md, 12/14): our own score of a Project, private to its
// people and their agents, read only from evidence a connected source wrote
// itself (the caller hands in `sourced`). It is built from the same readings
// as everything else (level, consistency, slope, freshness) and states facts,
// never advice.
//
// Each part is a few checks; each check earns 0 to 1 on a sliding scale
// against a bar set where few projects reach it, so 100 is near impossible:
// full marks ask for progress nearly every day for twelve weeks, going live
// twice a week, ten thousand people a month, ten thousand dollars a month,
// and each still growing half again. A part its Stage expects with no source
// to read scores 0 there: unproven is not healthy. The formula depends on
// what the project is (made in code, or made and sold off a screen) and on
// its Stage. One formula for everyone, named by `formula`. Pure.

/** Changing a bar or a part makes a new formula: bump this. */
export const HEALTH_FORMULA = "health-3";

export type HealthTrack = "software" | "made";
export type HealthPartId = "shipping" | "production" | "usage" | "revenue";
/** met: at the bar; partly: some way to it; not-met: none; no-source: nothing reads it. */
export type HealthCheckState = "met" | "partly" | "not-met" | "no-source";

export interface HealthCheck {
  readonly id: string;
  /** The bar for full marks, in plain words. */
  readonly label: string;
  readonly state: HealthCheckState;
  /** 0 to 1. */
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
  /** 0 to 100 over all its checks; null when no source answers any. */
  readonly score: number | null;
  readonly checks: readonly HealthCheck[];
}

/** Why something is urgent, in the order focus uses: the first true one leads. */
export type HealthUrgency =
  | "quiet"
  | "broken"
  | "not-connected"
  | "slowing"
  | "below-the-bar";

export interface HealthUrgent {
  readonly why: HealthUrgency;
  /** The fact, never what to do about it. */
  readonly fact: string;
  readonly part: HealthPartId;
  /** Points of the score this costs today, rounded. */
  readonly points: number;
  /** Kinds of source that would answer it, for not-connected. */
  readonly fills: readonly SourceKind[];
}

/**
 * One thing holding the score back: what is missing, as a fact, and the
 * points full marks there would add. Every check short of its bar is one,
 * so these with the score account for the whole hundred.
 */
export interface HealthGap {
  readonly why: HealthUrgency;
  /** The fact, never what to do about it. */
  readonly fact: string;
  readonly part: HealthPartId;
  /** The check it is; null where a whole part has no source. */
  readonly check: string | null;
  /** Points of the score it holds back, rounded. */
  readonly points: number;
  /** Kinds of source that would answer it, for not-connected. */
  readonly fills: readonly SourceKind[];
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
  /** The mean of the parts its Stage expects, 0 to 100; null before Building. */
  readonly score: number | null;
  /** Expected parts with a source, of those expected. */
  readonly scored: number;
  readonly expected: number;
  readonly parts: readonly HealthPart[];
  /** At most three things costing the score most, most urgent first. */
  readonly urgent: readonly HealthUrgent[];
  /** Everything holding the score back, the most points first. */
  readonly gaps: readonly HealthGap[];
  /** Checks its Stage counts that are at their bar. */
  readonly done: number;
  /**
   * The score at the end of each of the last twelve weeks, oldest first;
   * null where nothing scored. readings.ts fills it; projectHealth alone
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
  // Made or sold off a screen: no deploys to read, and selling is the work.
  made: { shipping: "building", usage: "live", revenue: "used" },
};

/** The bars: full marks. Set so few projects reach them. */
const BAR = {
  /** Days with progress, of the last 28. */
  activeDays: 24,
  /** Days something went live, of the last 28. */
  liveDays: 8,
  /** People reached in 28 days, or a running total of people. */
  people: 10_000,
  /** Money in 28 days, in the payments' own currency. */
  money: 10_000,
  /** Payments in 28 days, when currencies are mixed. */
  payments: 100,
  /** The last 28 days against the 28 before: half again. */
  growth: 1.5,
} as const;

const SPAN = 28;
const WEEKS = 12;
const WINDOW = WEEKS * 7;

const SHIP_KINDS: Readonly<Record<HealthTrack, readonly SourceKind[]>> = {
  software: ["repo"],
  made: [
    ...new Set<SourceKind>([
      "store",
      "business",
      "device",
      "payments",
      ...OUTSIDE_KINDS,
    ]),
  ],
};
/** Sources whose writes are code being made. */
const CODE_KINDS: readonly SourceKind[] = ["repo", "deploy"];
/** Any source that writes work done counts as Shipping, whatever the track. */
const WORK_KINDS: readonly SourceKind[] = [
  ...new Set([...SHIP_KINDS.software, ...SHIP_KINDS.made, ...CODE_KINDS]),
];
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
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** A share of the bar, straight. */
const linear = (value: number, bar: number) => clamp(value / bar);
/** A share of the bar on a log scale: the first ten count as much as the next ninety. */
const logScale = (value: number, bar: number) =>
  value <= 0 ? 0 : clamp(Math.log10(1 + value) / Math.log10(1 + bar));
/**
 * Rising or falling: half as much as before earns nothing, holding level
 * earns half, half again earns full marks. Something new with nothing
 * before is half: too early to call a trend.
 */
function slopeEarned(recent: number, before: number): number {
  if (recent <= 0) {
    return 0;
  }
  if (before <= 0) {
    return 0.5;
  }
  return clamp((recent / before - 0.5) / (BAR.growth - 0.5));
}

function check(
  input: Omit<HealthCheck, "state" | "earned"> & { readonly earned: number },
): HealthCheck {
  const earned = Math.round(clamp(input.earned) * 1000) / 1000;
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
  // Code makes it software: a site, a visitor counter or Stripe alone says
  // nothing about how it is made, so they never cost a project for lacking a repo.
  const track: HealthTrack = sources.some((s) => CODE_KINDS.includes(s.kind))
    ? "software"
    : "made";
  const has = (kinds: readonly SourceKind[]) =>
    sources.some((s) => kinds.includes(s.kind));
  const sourceOf = new Map(sources.map((s) => [s.id, s]));
  const today = buffaloDay(now.getTime());
  const ago = (at: string) => today - buffaloDay(Date.parse(at));
  const within = (at: string, from: number, to: number) =>
    ago(at) >= from && ago(at) < to;
  const past = input.sourced.filter(
    (event) => Date.parse(event.at) <= now.getTime(),
  );
  /** Weeks of the last twelve in which `marked(daysAgo)` holds on some day. */
  const weeksOf = (daysAgo: readonly number[]) =>
    new Set(
      daysAgo.filter((d) => d >= 0 && d < WINDOW).map((d) => Math.floor(d / 7)),
    ).size;

  const shipping = (): HealthCheck[] => {
    const label = {
      level: `Progress on ${BAR.activeDays} of the last 28 days`,
      steady: "Progress every week for 12 weeks",
      slope: "Half again more progress than the 4 weeks before",
    };
    const fills = SHIP_KINDS[track];
    if (!has(WORK_KINDS)) {
      return [
        noSource("shipping.level", label.level, fills),
        noSource("shipping.steady", label.steady, fills),
        noSource("shipping.slope", label.slope, fills),
      ];
    }
    const recent = measures.daysWorked;
    const before = sum(measures.days.slice(-2 * SPAN, -SPAN));
    const weeks = measures.weekDays.filter((d) => d > 0).length;
    return [
      check({
        id: "shipping.level",
        label: label.level,
        earned: linear(recent, BAR.activeDays),
        fact: `Progress on ${recent} of the last 28 days`,
        fills,
      }),
      check({
        id: "shipping.steady",
        label: label.steady,
        earned: weeks / WEEKS,
        fact: `Progress in ${weeks} of the last 12 weeks`,
        fills,
      }),
      check({
        id: "shipping.slope",
        label: label.slope,
        earned: slopeEarned(recent, before),
        fact: `${counted(recent, "day")} of progress in the last 4 weeks, ${before} the 4 before`,
        fills,
      }),
    ];
  };

  const production = (): HealthCheck[] => {
    const label = {
      live: `Went live on ${BAR.liveDays} of the last 28 days`,
      regular: "Went live every week for 12 weeks",
      answers: "Its site passes its latest check",
    };
    const liveDays = [
      ...new Set(
        past
          .filter(
            (e) =>
              // A video, an event hosted or a listing counts toward Used, not here.
              releaseCounts(e, sourceOf.get(e.sourceId ?? "")) === "live" &&
              !(e.kind === "deploy" && NOT_PRODUCTION.test(e.title)),
          )
          .map((e) => ago(e.at)),
      ),
    ];
    const recent = liveDays.filter((d) => d < SPAN).length;
    const weeks = weeksOf(liveDays);
    const out: HealthCheck[] = has(LIVE_SOURCE_KINDS)
      ? [
          check({
            id: "production.live",
            label: label.live,
            earned: linear(recent, BAR.liveDays),
            fact: recent
              ? `Went live on ${counted(recent, "day")} in the last 4 weeks`
              : "Nothing went live in the last 4 weeks",
            fills: LIVE_SOURCE_KINDS,
          }),
          check({
            id: "production.regular",
            label: label.regular,
            earned: weeks / WEEKS,
            fact: `Went live in ${weeks} of the last 12 weeks`,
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
              ? `Its site ${result === "pass" ? "passed" : result === "warn" ? "warned on" : "failed"} its latest check`
              : "No check of its site has been read",
            fills: ["site"],
          }),
    );
    return out;
  };

  const usage = (): HealthCheck[] => {
    const label = {
      level: `${BAR.people.toLocaleString("en-US")} people a month`,
      steady: "People counted every week for 12 weeks",
      slope: "Half again more people than the 4 weeks before",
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
    const stocks = readings
      .filter((r) => !FLOW_NAME.test(r.name))
      .sort((a, b) => a.at.localeCompare(b.at));
    // People reached per day add up; a running total reads its latest value.
    const useFlow = flows.length > 0;
    const one = useFlow
      ? "person"
      : (stocks[0]?.name ?? "person").replace(/s$/u, "");
    const many = useFlow ? "people" : `${one}s`;
    const recent = useFlow
      ? sum(flows.filter((r) => within(r.at, 0, SPAN)).map((r) => r.value))
      : (stocks.filter((r) => within(r.at, 0, SPAN)).at(-1)?.value ?? 0);
    const before = useFlow
      ? sum(
          flows.filter((r) => within(r.at, SPAN, 2 * SPAN)).map((r) => r.value),
        )
      : (stocks.filter((r) => ago(r.at) >= SPAN).at(-1)?.value ?? 0);
    const weeks = weeksOf(
      (useFlow ? flows : stocks)
        .filter((r) => r.value > 0)
        .map((r) => ago(r.at)),
    );
    const words = (n: number) =>
      useFlow ? `${counted(n, one, many)} reached` : counted(n, one, many);
    return [
      check({
        id: "usage.level",
        label: label.level,
        earned: logScale(recent, BAR.people),
        fact:
          recent <= 0
            ? "No one counted in the last 4 weeks"
            : useFlow
              ? `${words(recent)} in the last 4 weeks`
              : `${words(recent)} now`,
        fills: USAGE_KINDS,
      }),
      check({
        id: "usage.steady",
        label: label.steady,
        earned: weeks / WEEKS,
        fact: `People counted in ${weeks} of the last 12 weeks`,
        fills: USAGE_KINDS,
      }),
      check({
        id: "usage.slope",
        label: label.slope,
        earned: slopeEarned(recent, before),
        fact: `${words(recent)} in the last 4 weeks, ${before.toLocaleString("en-US")} the 4 before`,
        fills: USAGE_KINDS,
      }),
    ];
  };

  const revenue = (): HealthCheck[] => {
    const label = {
      level: "$10,000 a month",
      steady: "Payments every week for 12 weeks",
      slope: "Half again more than the 4 weeks before",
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
    const asMoney = currencies.size <= 1;
    const currency = [...currencies][0] ?? "USD";
    const total = (from: number, to: number) => {
      const some = orders.filter((o) => within(o.at, from, to));
      return asMoney ? sum(some.map((o) => o.amount)) : some.length;
    };
    const words = (n: number) =>
      asMoney
        ? new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            maximumFractionDigits: 0,
          }).format(n)
        : counted(n, "payment");
    const recent = total(0, SPAN);
    const before = total(SPAN, 2 * SPAN);
    const weeks = weeksOf(orders.map((o) => ago(o.at)));
    return [
      check({
        id: "revenue.level",
        label: label.level,
        earned: logScale(recent, asMoney ? BAR.money : BAR.payments),
        fact:
          recent > 0
            ? `${words(recent)} in the last 4 weeks`
            : "No live payment in the last 4 weeks",
        fills: REVENUE_KINDS,
      }),
      check({
        id: "revenue.steady",
        label: label.steady,
        earned: weeks / WEEKS,
        fact: `Payments in ${weeks} of the last 12 weeks`,
        fills: REVENUE_KINDS,
      }),
      check({
        id: "revenue.slope",
        label: label.slope,
        earned: slopeEarned(recent, before),
        fact: `${words(recent)} in the last 4 weeks, ${words(before)} the 4 before`,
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
  const parts: HealthPart[] = (Object.keys(build) as HealthPartId[]).flatMap(
    (id) => {
      const from = EXPECTED_FROM[track][id];
      if (!from) {
        return [];
      }
      const checks = build[id]();
      const answered = checks.some((c) => c.state !== "no-source");
      return [
        {
          id,
          label: HEALTH_PART_LABEL[id],
          expected: stageAt >= STAGE_ORDER.indexOf(from),
          // Unproven is not healthy: a check no source answers earns 0.
          score: answered
            ? Math.round(
                (100 * sum(checks.map((c) => c.earned))) / checks.length,
              )
            : null,
          checks,
        },
      ];
    },
  );
  const expected = parts.filter((p) => p.expected);
  const score = expected.length
    ? Math.round(sum(expected.map((p) => p.score ?? 0)) / expected.length)
    : null;
  const gaps = gapsOf(expected, measures);
  return {
    formula: HEALTH_FORMULA,
    track,
    stage: input.stage,
    score,
    scored: expected.filter((p) => p.score !== null).length,
    expected: expected.length,
    parts,
    urgent: gaps
      .filter((g) => g.urgent)
      .sort(
        (a, b) =>
          URGENCY_ORDER.indexOf(a.why) - URGENCY_ORDER.indexOf(b.why) ||
          b.points - a.points,
      )
      .slice(0, 3)
      .map(({ why, fact, part, points, fills }) => ({
        why,
        fact,
        part,
        points,
        fills,
      })),
    gaps: gaps
      .sort(
        (a, b) =>
          b.points - a.points ||
          URGENCY_ORDER.indexOf(a.why) - URGENCY_ORDER.indexOf(b.why),
      )
      .map(({ urgent: _, ...gap }) => gap),
    done: expected.reduce(
      (n, p) => n + p.checks.filter((c) => c.state === "met").length,
      0,
    ),
    weeks: [score],
    funding: input.funding ?? null,
  };
}

const URGENCY_ORDER: readonly HealthUrgency[] = [
  "quiet",
  "broken",
  "not-connected",
  "slowing",
  "below-the-bar",
];

/** A part no source answers, said as what is missing. */
const NO_SOURCE_FACT: Readonly<Record<HealthPartId, string>> = {
  shipping: "Nothing shows work on it yet: no repo, deploys or orders",
  production: "Nothing shows it going live yet: no repo or deploys",
  usage: "Nothing counts people using it yet: no visitor counter or sales",
  revenue: "Nothing counts sales yet: no payments or store",
};

/**
 * Everything costing the score points, each a fact with what it costs;
 * nothing says what to do. `urgent` marks what focus would raise: quiet,
 * broken, not connected, slowing, or under half its bar. The urgent three
 * are those, in focus's order.
 */
function gapsOf(
  expected: readonly HealthPart[],
  measures: ProjectMeasures,
): (HealthGap & { readonly urgent: boolean })[] {
  const weight = (part: HealthPart) =>
    100 / expected.length / part.checks.length;
  const found: (HealthGap & { readonly urgent: boolean })[] = [];
  const lastActive = measures.days.lastIndexOf(1);
  const quietDays =
    lastActive === -1 ? null : measures.days.length - 1 - lastActive;
  const shippingPart = expected.find((p) => p.id === "shipping");
  const quiet =
    shippingPart !== undefined && quietDays !== null && quietDays >= QUIET_DAYS;
  if (quiet) {
    found.push({
      why: "quiet",
      fact: `No progress read in ${quietDays} days`,
      part: "shipping",
      check: null,
      points: Math.round(
        sum(
          shippingPart.checks.map((c) => (1 - c.earned) * weight(shippingPart)),
        ),
      ),
      fills: [],
      urgent: true,
    });
  }
  for (const part of expected) {
    // Quiet already holds every point Shipping loses; listing them again double counts.
    if (quiet && part.id === "shipping") {
      continue;
    }
    if (part.score === null) {
      found.push({
        why: "not-connected",
        fact: NO_SOURCE_FACT[part.id],
        part: part.id,
        check: null,
        points: Math.round(100 / expected.length),
        fills: [...new Set(part.checks.flatMap((c) => c.fills))],
        urgent: true,
      });
      continue;
    }
    for (const c of part.checks) {
      const at = {
        part: part.id,
        check: c.id,
        points: Math.round((1 - c.earned) * weight(part)),
      };
      if (c.state === "no-source") {
        found.push({
          ...at,
          why: "not-connected",
          fact:
            c.id === "production.answers"
              ? "No site, so nothing checks it’s up"
              : `No source shows whether ${c.label.charAt(0).toLowerCase()}${c.label.slice(1)}`,
          fills: c.fills,
          urgent: true,
        });
      } else if (c.earned < 1 && c.fact) {
        const why: HealthUrgency =
          c.id === "production.answers"
            ? "broken"
            : c.id.endsWith(".slope") && c.earned < 0.5
              ? "slowing"
              : "below-the-bar";
        found.push({
          ...at,
          why,
          fact: c.fact,
          fills: [],
          urgent: why !== "below-the-bar" || c.earned < 0.5,
        });
      }
    }
  }
  return found.filter((g) => g.points > 0);
}
