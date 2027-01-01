import type { DaysListed } from "@/jobs/history/listingTenure";
import { counted } from "@/lib/counted";
import { publicPageUrl } from "@/lib/publicPages";
import { formatPostedAmount, type PostedPaySummary } from "@/queries/jobRoles";
import {
  OCCUPATION_PROJECTIONS_DATASET,
  OCCUPATION_WAGES_DATASET,
  type OccupationBenchmark,
  type OccupationBenchmarks,
} from "@/reports/occupationBenchmarks";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * A citation kit is one occupation's current figures written so they can be
 * pasted into a grant, a story or a report: a paragraph, the figures behind
 * it, and a citation for each source. State figures and Buffalo Projects'
 * own posting counts sit side by side and are never combined, because they
 * cover different areas and measure different things.
 */
export const CITATION_KIT_PATH = "/data/jobs/cite";

/** Names the occupation the Cite page opens on. */
export const OCCUPATION_PARAM = "occupation";

/** The Cite page opened on one occupation: the address a citation prints. */
export function citationKitPath(socCode: string): string {
  return `${CITATION_KIT_PATH}?${OCCUPATION_PARAM}=${socCode}`;
}

/** What Buffalo Projects read for one occupation on its last run. */
export interface OccupationPostings {
  /** The newest source check behind the counts. */
  readonly asOf: string;
  readonly openings: number;
  readonly employers: number;
  readonly postingsWithPay: number;
  readonly pay: readonly PostedPaySummary[];
  readonly daysListed: DaysListed | null;
}

export type CitationSourceId =
  | "state-wages"
  | "state-projections"
  | "buffalo-projects";

export interface CitationFigure {
  readonly label: string;
  readonly value: string;
  readonly source: CitationSourceId;
}

export interface CitationSource {
  readonly id: CitationSourceId;
  /** Who publishes it, as shown beside a figure. */
  readonly name: string;
  /** The full reference, ready to paste. */
  readonly citation: string;
  readonly url: string;
}

export interface CitationKit {
  readonly socCode: string;
  readonly title: string;
  readonly path: string;
  /** The Buffalo date the posting counts were read. */
  readonly asOf: string;
  /** Open postings Buffalo Projects read for it; zero means state figures only. */
  readonly openings: number;
  /** How many of those state their pay. */
  readonly postingsWithPay: number;
  readonly paragraph: string;
  readonly figures: readonly CitationFigure[];
  readonly sources: readonly CitationSource[];
}

const whole = (value: number) => value.toLocaleString("en-US");
const dollars = (value: number) => `$${whole(value)}`;

/** The pay period most postings use, with enough of them for a median. */
function typicalPostedPay(
  pay: readonly PostedPaySummary[],
): { range: string; unit: string } | null {
  let largest: PostedPaySummary | undefined;
  for (const summary of pay) {
    if (!largest || summary.postings > largest.postings) {
      largest = summary;
    }
  }
  if (!largest || largest.medianLow === null || largest.medianHigh === null) {
    return null;
  }
  const low = formatPostedAmount(largest.medianLow, largest.period);
  const high = formatPostedAmount(largest.medianHigh, largest.period);
  return {
    range: low === high ? low : `${low} to ${high}`,
    unit: largest.period === "hour" ? "an hour" : "a year",
  };
}

function direction(changePercent: number): string {
  const rounded = Math.round(Math.abs(changePercent));
  if (rounded === 0) {
    return "to hold steady";
  }
  return `to ${changePercent > 0 ? "grow" : "fall"} ${rounded}%`;
}

function stateSentences(
  work: string,
  benchmark: OccupationBenchmark,
  years: { base: number; projected: number },
): string[] {
  const sentences: string[] = [];
  const { employment, medianWage, entryWage, projection } = benchmark;
  if (employment !== null && medianWage !== null) {
    sentences.push(
      `The New York State Department of Labor counts about ${whole(employment)} jobs for ${work} in its Western New York region, at a median wage of ${dollars(medianWage)} a year.`,
    );
  } else if (employment !== null) {
    sentences.push(
      `The New York State Department of Labor counts about ${whole(employment)} jobs for ${work} in its Western New York region.`,
    );
  } else if (medianWage !== null) {
    sentences.push(
      `The New York State Department of Labor puts the median wage for ${work} in its Western New York region at ${dollars(medianWage)} a year.`,
    );
  }
  if (entryWage !== null && medianWage !== null) {
    sentences.push(`Entry-level wages average ${dollars(entryWage)}.`);
  }
  if (projection) {
    sentences.push(
      `The state projects employment ${direction(projection.changePercent)} between ${years.base} and ${years.projected}, with about ${counted(projection.annualOpenings, "opening")} a year.`,
    );
  }
  return sentences;
}

function postingSentences(postings: OccupationPostings): string[] {
  if (postings.openings === 0) {
    return [];
  }
  const sentences = [
    `On ${formatBuffaloDate(postings.asOf)}, Buffalo Projects read ${counted(postings.openings, "open posting")} coded to this occupation, from ${counted(postings.employers, "employer")}, in its Buffalo and Western New York jobs index.`,
  ];
  if (postings.postingsWithPay > 0) {
    const typical = typicalPostedPay(postings.pay);
    const stated = `Of those, ${whole(postings.postingsWithPay)} ${postings.postingsWithPay === 1 ? "states" : "state"} the pay`;
    sentences.push(
      typical
        ? `${stated}, typically ${typical.range} ${typical.unit}.`
        : `${stated}.`,
    );
  }
  if (postings.daysListed) {
    sentences.push(
      `Since ${formatBuffaloDate(postings.daysListed.since)}, postings coded to it have stayed up a median of ${counted(postings.daysListed.days, "day")}.`,
    );
  }
  return sentences;
}

function stateFigures(
  benchmark: OccupationBenchmark,
  years: { base: number; projected: number },
): CitationFigure[] {
  const figures: CitationFigure[] = [];
  const add = (
    label: string,
    value: number | null,
    format: (value: number) => string,
  ) => {
    if (value !== null) {
      figures.push({ label, value: format(value), source: "state-wages" });
    }
  };
  add("Jobs", benchmark.employment, whole);
  add("Median wage, a year", benchmark.medianWage, dollars);
  add("Entry wage, a year", benchmark.entryWage, dollars);
  add("Experienced wage, a year", benchmark.experiencedWage, dollars);
  if (benchmark.projection) {
    const { base, projected, changePercent, annualOpenings } =
      benchmark.projection;
    figures.push(
      {
        label: `Jobs, ${years.base} to ${years.projected}`,
        value: `${whole(base)} to ${whole(projected)} (${changePercent > 0 ? "+" : ""}${changePercent.toFixed(1)}%)`,
        source: "state-projections",
      },
      {
        label: "Projected openings a year",
        value: whole(annualOpenings),
        source: "state-projections",
      },
    );
  }
  return figures;
}

function postingFigures(postings: OccupationPostings): CitationFigure[] {
  // No coded posting is not a count of zero openings: part of the index is
  // uncoded, so the kit stays silent instead of citing a zero.
  if (postings.openings === 0) {
    return [];
  }
  const source = "buffalo-projects" as const;
  const figures: CitationFigure[] = [
    { label: "Open postings read", value: whole(postings.openings), source },
    { label: "Employers posting", value: whole(postings.employers), source },
    {
      label: "Postings that state pay",
      value: whole(postings.postingsWithPay),
      source,
    },
  ];
  const typical = typicalPostedPay(postings.pay);
  if (typical) {
    figures.push({
      label: `Typical posted pay, ${typical.unit}`,
      value: typical.range,
      source,
    });
  }
  if (postings.daysListed) {
    figures.push({
      label: "Median days listed",
      value: `${whole(postings.daysListed.days)} (${counted(postings.daysListed.postings, "closed posting")})`,
      source,
    });
  }
  return figures;
}

/** One occupation's paragraph, figures and references, from what is given. */
export function composeCitationKit(input: {
  socCode: string;
  benchmark: OccupationBenchmark;
  published: Pick<
    OccupationBenchmarks,
    "retrievedAt" | "wages" | "projections"
  >;
  postings: OccupationPostings;
}): CitationKit {
  const { socCode, benchmark, published, postings } = input;
  const path = citationKitPath(socCode);
  const work = benchmark.title.toLowerCase();
  const years = {
    base: published.projections.baseYear,
    projected: published.projections.projectedYear,
  };
  const retrieved = formatBuffaloDate(published.retrievedAt);
  const read = formatBuffaloDate(postings.asOf);
  const figures = [
    ...stateFigures(benchmark, years),
    ...postingFigures(postings),
  ];
  const used = new Set(figures.map((figure) => figure.source));
  const sources: CitationSource[] = [
    {
      id: "state-wages" as const,
      name: "NYS Department of Labor, wage survey",
      citation: `${published.wages.source}, ${OCCUPATION_WAGES_DATASET.area}, ${published.wages.period}. ${OCCUPATION_WAGES_DATASET.url} (retrieved ${retrieved}).`,
      url: OCCUPATION_WAGES_DATASET.url,
    },
    {
      id: "state-projections" as const,
      name: "NYS Department of Labor, projections",
      citation: `${published.projections.source}, ${OCCUPATION_PROJECTIONS_DATASET.area}, ${years.base}–${years.projected}. ${OCCUPATION_PROJECTIONS_DATASET.url} (retrieved ${retrieved}).`,
      url: OCCUPATION_PROJECTIONS_DATASET.url,
    },
    {
      id: "buffalo-projects" as const,
      name: "Buffalo Projects, job postings",
      citation: `Buffalo Projects, Buffalo Jobs Data: ${benchmark.title} (SOC ${socCode}), postings read ${read}. ${publicPageUrl(path)}. CC BY 4.0.`,
      url: publicPageUrl(path),
    },
  ].filter((source) => used.has(source.id));
  return {
    socCode,
    title: benchmark.title,
    path,
    asOf: postings.asOf,
    openings: postings.openings,
    postingsWithPay: postings.postingsWithPay,
    paragraph: [
      ...stateSentences(work, benchmark, years),
      ...postingSentences(postings),
    ].join(" "),
    figures,
    sources,
  };
}

/** The paragraph followed by its references, as one block to paste. */
export function citationKitText(
  kit: Pick<CitationKit, "paragraph" | "sources">,
): string {
  return [
    kit.paragraph,
    "",
    "Sources:",
    ...kit.sources.map((source) => source.citation),
  ].join("\n");
}
