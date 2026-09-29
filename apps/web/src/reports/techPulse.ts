import { z } from "zod";

import type { JobHistory, JobHistoryRecord } from "@/changes/jobHistory";
import {
  isTechRecord,
  jobTrends,
  type DateRange,
  type JobGroup,
  type JobTrends,
} from "@/changes/jobTrends";
import { todayIso } from "@/time/buffaloDate";

/**
 * The WNY Tech Hiring Pulse: a monthly edition frozen from the committed job
 * history, counting tech postings (see `isTechOccupation`) against every
 * posting placed in Western New York.
 *
 * On 2026-09-25 new ingestion widened the sources collected, so earlier days
 * are not comparable with later ones. September 2026 is therefore a baseline
 * edition: the postings listed on its last observed day, with no movement.
 * Monthly editions start with October 2026 and report whole-month totals,
 * never daily flows, because a missed daily run piles its openings and
 * closings onto the next observed day.
 */
export const PULSE_BASELINE_EDITION = "2026-09";
export const PULSE_COMPARABLE_FROM = "2026-09-25";

const TOP = 10;

const GroupSchema = z.object({
  value: z.string().nullable(),
  label: z.string().nullable(),
  active: z.number().int(),
  /** Null in the baseline edition, which reports no movement. */
  opened: z.number().int().nullable(),
  closed: z.number().int().nullable(),
  disclosedShare: z.number().nullable(),
  medianAnnual: z.number().nullable(),
});
export type PulseGroup = z.infer<typeof GroupSchema>;

const SliceSchema = z.object({
  /** Postings listed in any snapshot in the period. */
  active: z.number().int(),
  /** Postings listed in the period's last snapshot. */
  activeAtEnd: z.number().int(),
  /** Whole-period totals; null in the baseline edition. */
  movement: z
    .object({
      opened: z.number().int(),
      reopened: z.number().int(),
      closed: z.number().int(),
      /** Already listed when their source was first collected; not `opened`. */
      onboarded: z.number().int(),
    })
    .nullable(),
  pay: z.object({
    disclosedShare: z.number().nullable(),
    medianAnnual: z.number().nullable(),
  }),
  employers: z.array(GroupSchema),
  occupations: z.array(GroupSchema),
  seniority: z.array(GroupSchema),
  workModes: z.array(GroupSchema),
});
export type PulseSlice = z.infer<typeof SliceSchema>;

export const TechPulseEditionSchema = z.object({
  edition: z.string().regex(/^\d{4}-\d{2}$/),
  kind: z.enum(["baseline", "monthly"]),
  monthLabel: z.string(),
  publishedOn: z.string(),
  rebuiltOn: z.string(),
  sourceCommit: z.string(),
  period: z.object({ from: z.string(), to: z.string() }),
  /** The newest snapshot the edition reads. */
  snapshotAt: z.string(),
  days: z.number().int(),
  observedDays: z.number().int(),
  coding: z.object({
    tech: z.number().int(),
    other: z.number().int(),
    uncoded: z.number().int(),
  }),
  all: SliceSchema,
  tech: SliceSchema,
  coverage: z.object({
    sources: z.number().int(),
    /** Every employer with a posting in the period, most postings first. */
    employers: z.array(z.object({ label: z.string(), active: z.number() })),
  }),
});
export type TechPulseEdition = z.infer<typeof TechPulseEditionSchema>;

export interface TechPulseIdentity {
  edition: string;
  publishedOn: string;
  rebuiltOn: string;
  sourceCommit: string;
}

function monthLabel(edition: string): string {
  return new Date(`${edition}-01T12:00:00Z`).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function lastDayOf(edition: string): string {
  const year = Number(edition.slice(0, 4));
  const month = Number(edition.slice(5, 7));
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/**
 * The days an edition reads. A monthly edition needs a snapshot on or after
 * the month's last day, so a month is never published before it ends.
 */
export function pulsePeriod(
  history: JobHistory,
  edition: string,
): { kind: TechPulseEdition["kind"]; period: DateRange } {
  if (edition < PULSE_BASELINE_EDITION) {
    throw new Error(
      `${edition} is before the ${PULSE_BASELINE_EDITION} baseline edition`,
    );
  }
  const days = history.snapshots.map((snapshot) =>
    todayIso(new Date(snapshot)),
  );
  const to = lastDayOf(edition);
  if (edition === PULSE_BASELINE_EDITION) {
    const observed = days
      .filter((day) => day >= PULSE_COMPARABLE_FROM && day <= to)
      .at(-1);
    if (!observed) {
      throw new Error(`No snapshot from ${PULSE_COMPARABLE_FROM} to ${to}`);
    }
    return { kind: "baseline", period: { from: observed, to: observed } };
  }
  if (!days.some((day) => day >= to)) {
    throw new Error(`${edition} has not ended in the history (needs ${to})`);
  }
  return { kind: "monthly", period: { from: `${edition}-01`, to } };
}

function group(entry: JobGroup, movement: boolean): PulseGroup {
  return {
    value: entry.value,
    label: entry.label,
    active: entry.active,
    opened: movement ? entry.opened : null,
    closed: movement ? entry.closed : null,
    disclosedShare: entry.disclosedShare,
    medianAnnual: entry.medianAnnual,
  };
}

function slice(trends: JobTrends, movement: boolean): PulseSlice {
  const groups = (entries: JobGroup[]) =>
    entries.map((entry) => group(entry, movement));
  return {
    active: trends.active,
    activeAtEnd: trends.daily.filter((day) => day.observed).at(-1)?.active ?? 0,
    movement: movement
      ? {
          opened: trends.totals.opened,
          reopened: trends.totals.reopened,
          closed: trends.totals.closed,
          onboarded: trends.totals.onboarded,
        }
      : null,
    pay: trends.pay,
    employers: groups(trends.by.employer.slice(0, TOP)),
    occupations: groups(
      trends.by.occupation
        .filter((entry) => entry.value !== null)
        .slice(0, TOP),
    ),
    seniority: groups(trends.by.seniority),
    workModes: groups(trends.by.workMode),
  };
}

const regional = (record: JobHistoryRecord) => record.regional;

export function buildTechPulseEdition(
  history: JobHistory,
  identity: TechPulseIdentity,
): TechPulseEdition {
  const { kind, period } = pulsePeriod(history, identity.edition);
  const movement = kind === "monthly";
  const all = jobTrends(history, period, regional);
  const tech = jobTrends(
    history,
    period,
    (record) => regional(record) && isTechRecord(record),
  );
  const coded = (value: string | null) =>
    all.by.tech.find((entry) => entry.value === value)?.active ?? 0;
  const snapshotAt = history.snapshots
    .filter((snapshot) => todayIso(new Date(snapshot)) <= period.to)
    .at(-1)!;
  return TechPulseEditionSchema.parse({
    ...identity,
    kind,
    monthLabel: monthLabel(identity.edition),
    period,
    snapshotAt,
    days: all.daily.length,
    observedDays: all.daily.filter((day) => day.observed).length,
    coding: {
      tech: coded("tech"),
      other: coded("other"),
      uncoded: coded(null),
    },
    all: slice(all, movement),
    tech: slice(tech, movement),
    coverage: {
      sources: all.by.source.filter((entry) => entry.active > 0).length,
      employers: all.by.employer
        .filter((entry) => entry.active > 0)
        .map((entry) => ({
          label: entry.label ?? "Employer not named",
          active: entry.active,
        })),
    },
  });
}

export const TECH_PULSE_CSV_HEADINGS = [
  "edition",
  "scope",
  "table",
  "code",
  "label",
  "postings_listed",
  "opened",
  "closed",
  "pay_disclosed_share",
  "median_annual_pay_usd",
] as const;

type CsvRow = Array<string | number | null>;

function sliceRows(scope: "tech" | "all", data: PulseSlice): CsvRow[] {
  const tables: Array<[string, PulseGroup[]]> = [
    ["employers", data.employers],
    ["occupations", data.occupations],
    ["seniority", data.seniority],
    ["work_mode", data.workModes],
  ];
  return [
    [
      scope,
      "total",
      null,
      null,
      data.active,
      data.movement?.opened ?? null,
      data.movement?.closed ?? null,
      data.pay.disclosedShare,
      data.pay.medianAnnual,
    ],
    ...tables.flatMap(([table, groups]) =>
      groups.map((entry) => [
        scope,
        table,
        table === "occupations" ? entry.value : null,
        table === "occupations" || table === "employers"
          ? entry.label
          : (entry.value ?? "unstated"),
        entry.active,
        entry.opened,
        entry.closed,
        entry.disclosedShare,
        entry.medianAnnual,
      ]),
    ),
  ];
}

function cell(value: string | number | null): string {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

/**
 * The edition's aggregate tables, one table row per line. Opened and closed
 * are blank in the baseline edition, which reports no movement.
 */
export function techPulseCsv(edition: TechPulseEdition): string {
  const coding = (label: string, count: number): CsvRow => [
    "all",
    "occupation_coding",
    null,
    label,
    count,
  ];
  const rows: CsvRow[] = [
    ...sliceRows("tech", edition.tech),
    ...sliceRows("all", edition.all),
    coding("tech", edition.coding.tech),
    coding("other", edition.coding.other),
    coding("uncoded", edition.coding.uncoded),
    ...edition.coverage.employers.map((employer) => [
      "all",
      "coverage",
      null,
      employer.label,
      employer.active,
    ]),
  ];
  return `${[
    TECH_PULSE_CSV_HEADINGS.map(cell).join(","),
    ...rows.map((row) =>
      TECH_PULSE_CSV_HEADINGS.map((_, index) =>
        cell(index === 0 ? edition.edition : (row[index - 1] ?? null)),
      ).join(","),
    ),
  ].join("\n")}\n`;
}
