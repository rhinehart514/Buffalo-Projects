import { z } from "zod";

import { COVERAGE_GROUPS } from "./marketCoverage";

import type { RegisteredSources } from "@/jobs/finder/registered";
import type { FrameCheck } from "@/jobs/frame/check";
import {
  DEAD_LETTER_REASON_IDS,
  DEAD_LETTER_REASONS,
  deadLetterReason,
  type DeadLetter,
  type DeadLetterReason,
  type GateNote,
} from "@/jobs/frame/deadLetters";
import {
  catchRates,
  estimatePayrollEmployers,
  type PayrollEstimate,
} from "@/jobs/frame/estimate";
import type { FrameEmployer } from "@/jobs/frame/link";
import { FRAME_LISTS, type FrameList } from "@/jobs/frame/listing";
import { WNY_COUNTIES } from "@/places/wnyMunicipalities";

/**
 * The frame, counted for the public: how many employers the lists hold, how
 * many they miss, how many post jobs online and how many of those we read.
 * Counts only. The frame itself stays out of the repository.
 */
const count = z.number().int().nonnegative();

const EstimateSchema = z.object({
  onFilings: count,
  onLoans: count,
  onBoth: count,
  estimated: count,
  listed: count,
  share: z.number().min(0).max(1),
});

const TallySchema = z.object({
  /** Employers and self-employed people the lists hold. */
  employers: count,
  /** Of those, employers whose own site or hiring system lists jobs. */
  postOnline: count,
  /** Of those, employers a registered Job Source reads. */
  read: count,
});
export type FrameTally = z.infer<typeof TallySchema>;

export const FrameReportSchema = z.object({
  /** When the lists were joined and the websites last visited. */
  builtAt: z.iso.datetime(),
  lists: z.array(
    z.object({
      name: z.string(),
      url: z.url(),
      period: z.string(),
      employers: count,
      /** Of those, on another list too. */
      alsoElsewhere: count,
    }),
  ),
  total: TallySchema.extend({ withWebsite: count }),
  estimate: EstimateSchema.nullable(),
  estimateBySize: z.array(EstimateSchema.extend({ label: z.string() })),
  counties: z.array(TallySchema.extend({ county: z.enum(WNY_COUNTIES) })),
  /** By the coverage groups; employers of no known industry are left out. */
  industries: z.array(
    TallySchema.extend({ id: z.string(), label: z.string() }),
  ),
  /** Every employer no source reads, by why. */
  unread: z.array(
    z.object({
      reason: z.enum(DEAD_LETTER_REASON_IDS),
      label: z.string(),
      employers: count,
    }),
  ),
});
export type FrameReport = z.infer<typeof FrameReportSchema>;

export const FRAME_LIST_SOURCES: Record<
  FrameList,
  { name: string; url: string; period: string }
> = {
  map: {
    name: "Overture Maps places",
    url: "https://docs.overturemaps.org/guides/places/",
    period: "December 2026",
  },
  filings: {
    name: "U.S. Department of Labor, Form 5500 filings of every size",
    url: "https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/public-disclosure/foia/form-5500-datasets",
    period: "Plan year 2024",
  },
  loans: {
    name: "SBA Paycheck Protection Program loans, two or more jobs",
    url: "https://data.sba.gov/dataset/ppp-foia",
    period: "2020 and 2021",
  },
  licenses: {
    name: "New York State food, liquor, vehicle and health licenses",
    url: "https://data.ny.gov/",
    period: "December 2026",
  },
};

const SIZES = [
  { label: "Fewer than 10 people", from: 0, to: 10 },
  { label: "10 to 49 people", from: 10, to: 50 },
  { label: "50 or more people", from: 50, to: Infinity },
] as const;

export interface FrameOutcome {
  employer: FrameEmployer;
  /** The Job Source that reads it, or why none does. */
  source: string | null;
  reason: DeadLetterReason | null;
  detail: string | null;
  check: FrameCheck["check"] | undefined;
}

/** What became of every employer in the frame. */
export function frameOutcomes(
  employers: readonly FrameEmployer[],
  checks: ReadonlyMap<string, FrameCheck>,
  registered: RegisteredSources,
  gate: ReadonlyMap<string, GateNote>,
): FrameOutcome[] {
  return employers.map((employer) => {
    const check = employer.site ? checks.get(employer.site)?.check : undefined;
    const source =
      (employer.site && registered.bySite(employer.site)) ||
      (check?.website && registered.bySite(check.website.url)) ||
      [employer.name, ...employer.names]
        .map((name) => registered.byName(name))
        .find(Boolean) ||
      (check?.candidate && registered.byCandidate(check.candidate)) ||
      // A visit remembers its source; the source may have been removed since.
      (check?.registeredAs && registered.has(check.registeredAs)
        ? check.registeredAs
        : null) ||
      null;
    if (source) {
      return { employer, check, source, reason: null, detail: null };
    }
    const note = check?.candidate
      ? gate.get(check.candidate.source.sourceId)
      : undefined;
    const reason = deadLetterReason(check, employer.site !== null, note);
    return {
      employer,
      check,
      source: null,
      reason,
      detail: reason === "failed-check" ? (note?.reasons[0] ?? null) : null,
    };
  });
}

const posts = ({ source, reason }: FrameOutcome) =>
  source !== null || (reason !== null && DEAD_LETTER_REASONS[reason].posts);

function tally(outcomes: readonly FrameOutcome[]): FrameTally {
  return {
    employers: outcomes.length,
    postOnline: outcomes.filter(posts).length,
    read: outcomes.filter(({ source }) => source !== null).length,
  };
}

function rounded(estimate: PayrollEstimate): PayrollEstimate {
  return { ...estimate, share: Math.round(estimate.share * 1000) / 1000 };
}

export function frameReport(
  outcomes: readonly FrameOutcome[],
  builtAt: string,
): FrameReport {
  const employers = outcomes.map(({ employer }) => employer);
  const rates = catchRates(employers);
  const estimate = estimatePayrollEmployers(employers);
  return FrameReportSchema.parse({
    builtAt,
    lists: FRAME_LISTS.map((list) => ({
      ...FRAME_LIST_SOURCES[list],
      ...rates[list],
    })),
    total: {
      ...tally(outcomes),
      withWebsite: employers.filter(({ site }) => site !== null).length,
    },
    estimate: estimate && rounded(estimate),
    estimateBySize: SIZES.flatMap(({ label, from, to }) => {
      const sized = estimatePayrollEmployers(
        employers.filter(
          ({ people }) => people !== null && people >= from && people < to,
        ),
      );
      return sized ? [{ label, ...rounded(sized) }] : [];
    }),
    counties: WNY_COUNTIES.map((county) => ({
      county,
      ...tally(
        outcomes.filter(({ employer }) => employer.counties.includes(county)),
      ),
    })),
    industries: COVERAGE_GROUPS.map(({ id, label, sectors }) => ({
      id,
      label,
      ...tally(
        outcomes.filter(({ employer }) => sectors.includes(employer.sector)),
      ),
    })),
    unread: DEAD_LETTER_REASON_IDS.map((reason) => ({
      reason,
      label: DEAD_LETTER_REASONS[reason].label,
      employers: outcomes.filter((outcome) => outcome.reason === reason).length,
    })).filter(({ employers: unread }) => unread > 0),
  });
}

/** The queue: employers that post jobs we do not read, most people first. */
export function deadLetters(outcomes: readonly FrameOutcome[]): DeadLetter[] {
  return outcomes.flatMap(({ employer, check, source, reason, detail }) =>
    source === null &&
    reason !== null &&
    DEAD_LETTER_REASONS[reason].posts &&
    check?.website
      ? [
          {
            employer: check.candidate?.source.organization ?? employer.name,
            counties: [...employer.counties],
            website: check.website.url,
            careersUrl: check.careersUrl,
            system: check.system,
            reason,
            detail,
            checkedOn: check.checkedAt.slice(0, 10),
          },
        ]
      : [],
  );
}
