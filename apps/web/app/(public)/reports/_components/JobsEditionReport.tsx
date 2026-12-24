import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";

import { formatReportDay } from "./formatReportDay";
import post from "./JobsEditionPost.module.css";
import { ReportCorrections } from "./ReportCorrections";
import { MOTION_GATE, ReportMotion } from "./ReportMotion";

import { CopyButton } from "@/components/common/CopyButton";
import { Link } from "@/components/common/Link";
import { DetailHead, DetailPage } from "@/components/patterns/Detail";
import { ButtonLink } from "@/components/ui/Button";
import type { Sector, SourceTier } from "@/jobs/schema";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import {
  change,
  editionCoverage,
  editionGrowth,
  type EditionGrowth,
} from "@/reports/editionGrowth";
import { JOBS_EDITIONS } from "@/reports/editions";
import { samePayBasis, type JobsEdition } from "@/reports/jobsEdition";
import {
  JOBS_EDITIONS_PATH,
  jobsEditionPath,
} from "@/reports/jobsEditionPaths";
import type { MarketCoverage } from "@/reports/marketCoverage";

const SITE_URL = PUBLIC_SITE_URL;

const SECTOR_LABELS: Record<Sector, string> = {
  education: "Education",
  healthcare: "Health care",
  public_service: "Public service",
  arts_culture: "Arts and culture",
  nonprofit_community: "Nonprofit and community",
  finance_insurance: "Finance and insurance",
  professional_services: "Professional services",
  technology: "Technology",
  manufacturing: "Manufacturing",
  construction_trades: "Construction and trades",
  energy_utilities: "Energy and utilities",
  logistics_transportation: "Logistics and transportation",
  retail_hospitality_food: "Retail, hospitality, and food",
  media: "Media",
  training_apprenticeship: "Training and apprenticeships",
  multi_sector_board: "Multi-sector boards",
  unknown: "Not stated",
};

const SOURCE_TIER_LABELS = new Map(
  Object.entries({
    "canonical-employer": "Employer career sites",
    "organization-posted": "Posted by the employer on Buffalo Projects",
    "official-public": "Public-sector job boards",
    "local-board": "Local job boards",
    "official-program": "Program listings",
    "staffing-agency": "Staffing agencies",
    secondary: "Secondary listings",
    unknown: "Other sources",
  } satisfies Record<SourceTier, string>),
);

const SECTION_IDS = {
  findings: "key-findings",
  coverage: "coverage",
  likeForLike: "like-for-like",
  employers: "employers",
  pay: "pay",
  age: "listing-age",
  unstated: "unstated",
  sources: "sources",
  method: "method",
  cite: "cite",
} as const;

function reportTitle(edition: JobsEdition): string {
  return `Buffalo and WNY jobs report: ${edition.monthLabel}`;
}

/** The newest edition, at the address that always shows the newest one. */
function latestTitle(edition: JobsEdition): string {
  return `Buffalo jobs report: ${edition.monthLabel} hiring snapshot`;
}

function reportUrl(edition: JobsEdition, latest = false): string {
  return `${SITE_URL}${latest ? JOBS_EDITIONS_PATH : jobsEditionPath(edition.edition)}`;
}

function csvPath(edition: JobsEdition): string {
  return `/reports/${edition.slug}.csv`;
}

function share(count: number, total: number): string {
  return total > 0 ? `${((count / total) * 100).toFixed(1)}%` : "0%";
}

function percent(ratio: number | null, digits = 1): string {
  return ratio === null ? "—" : `${(ratio * 100).toFixed(digits)}%`;
}

function signedPercent(ratio: number | null): string {
  if (ratio === null) {
    return "new";
  }
  const value = (ratio * 100).toFixed(1);
  return ratio > 0 ? `+${value}%` : ratio < 0 ? `−${value.slice(1)}%` : "0%";
}

function number(value: number): string {
  return value.toLocaleString("en-US");
}

function times(after: number, before: number): string {
  return `${(after / before).toFixed(1)}×`;
}

/** 0.081 -> 12, read "one in 12". */
function oneIn(coverage: number | null): number | null {
  return coverage && coverage > 0 ? Math.round(1 / coverage) : null;
}

function checkedWindow(edition: JobsEdition): string {
  const from = formatReportDay(edition.checkedFrom);
  const through = formatReportDay(edition.checkedThrough);
  return from === through ? `on ${from}` : `between ${from} and ${through}`;
}

function dollars(value: number | null, cents = false): string {
  if (value === null) {
    return "not published";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(value);
}

function countOf(counts: JobsEdition["workModes"], key: string): number {
  return counts.find((entry) => entry.key === key)?.count ?? 0;
}

function sectorLabel(key: string): string {
  return SECTOR_LABELS[key as Sector] ?? key;
}

function listPhrase(items: readonly string[]): string {
  if (items.length <= 2) {
    return items.join(" and ");
  }
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

/** `latest` describes /reports/buffalo-jobs, which shows this edition. */
export function jobsEditionMetadata(
  edition: JobsEdition,
  { latest = false }: { latest?: boolean } = {},
): Metadata {
  const title = latest ? latestTitle(edition) : reportTitle(edition);
  const description = metaDescription(
    `${number(edition.openings)} openings at ${edition.employerCount} Buffalo and WNY employers, read from ${edition.sourceCount} sources: coverage, like-for-like change, sectors and pay, with an open CSV.`,
  );
  return publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: reportUrl(edition, latest) },
    openGraph: {
      title,
      description,
      url: reportUrl(edition, latest),
      type: "article",
      publishedTime: edition.publishedOn,
      modifiedTime: edition.rebuiltOn,
    },
    twitter: { card: "summary_large_image", title, description },
    other: {
      citation_title: `Buffalo jobs report: ${edition.monthLabel}`,
      citation_author: "Buffalo Projects",
      citation_publication_date: edition.publishedOn.replaceAll("-", "/"),
      citation_technical_report_institution: "Buffalo Projects",
      citation_technical_report_number: edition.edition,
    },
  });
}

/* ---- Citation ------------------------------------------------------------ */

function citation(edition: JobsEdition) {
  const url = reportUrl(edition);
  const published = new Date(`${edition.publishedOn}T12:00:00Z`);
  const year = published.getUTCFullYear();
  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(published);
  const bibMonth = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  })
    .format(published)
    .toLowerCase();
  const apa = `Buffalo Projects. (${year}, ${monthDay}). Buffalo jobs report: ${edition.monthLabel} (Edition ${edition.edition}) [Report and data set]. ${url}`;
  const bibtex = [
    `@techreport{buffaloprojects_jobs_${edition.edition.replace("-", "_")},`,
    `  author      = {{Buffalo Projects}},`,
    `  title       = {Buffalo Jobs Report: ${edition.monthLabel}},`,
    `  institution = {Buffalo Projects},`,
    `  type        = {Monthly edition},`,
    `  number      = {${edition.edition}},`,
    `  year        = {${year}},`,
    `  month       = ${bibMonth},`,
    `  url         = {${url}},`,
    `  note        = {Snapshot of ${formatReportDay(edition.snapshotGeneratedAt)}. Data licensed CC BY 4.0}`,
    `}`,
  ].join("\n");
  return { apa, bibtex, url };
}

/* ---- Small chart parts ---------------------------------------------------- */

/** Row order for staggered motion; the CSS reads it as a delay. */
function stagger(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

function Bar({
  value,
  max,
  tone = "ink",
}: {
  value: number;
  max: number;
  /** Greys only: blue on this site means an action or something live. */
  tone?: "ink" | "ink-2" | "ink-3";
}) {
  const width =
    max > 0 ? Math.max((value / max) * 100, value > 0 ? 0.6 : 0) : 0;
  const className =
    tone === "ink-2"
      ? post["barInk2"]
      : tone === "ink-3"
        ? post["barInk3"]
        : post["bar"];
  return <span className={className} style={{ width: `${width}%` }} />;
}

function Footnote({ n }: { n: number }) {
  return (
    <sup className={post["sup"]}>
      <a href={`#fn-${n}`} aria-label={`Note ${n}`}>
        {n}
      </a>
    </sup>
  );
}

function Figure({
  n,
  title,
  caption,
  children,
}: {
  n: number;
  title: string;
  caption: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure
      className={post["figure"]}
      aria-labelledby={`figure-${n}`}
      data-reveal
    >
      <div className={post["figureFrame"]}>
        <p className={post["figureTitle"]} id={`figure-${n}`}>
          {title}
        </p>
        {children}
      </div>
      <figcaption className={post["caption"]}>
        <b>Figure {n}.</b> {caption}
      </figcaption>
    </figure>
  );
}

/* ---- Figures ------------------------------------------------------------- */

function EditionsFigure({
  n,
  edition,
  growth,
}: {
  n: number;
  edition: JobsEdition;
  growth: EditionGrowth;
}) {
  const editions = [...JOBS_EDITIONS]
    .filter((entry) => entry.edition <= edition.edition)
    .reverse();
  const max = Math.max(...editions.map((entry) => entry.openings));
  return (
    <Figure
      n={n}
      title="Openings counted in each monthly edition"
      caption={
        <>
          Each bar is one frozen edition. In {edition.monthLabel}, the dark
          segment is openings at the {growth.matched.length} sources the{" "}
          {growth.previous.monthLabel} edition also read; the lighter segment is
          openings at {growth.added.length} sources added since. Coverage is
          each edition&rsquo;s openings against the same BLS benchmark.
        </>
      }
    >
      <div className={post["legend"]} aria-hidden="true">
        <span className={post["legendKey"]}>
          <span className={post["swatch"]} /> Sources read in both months
        </span>
        <span className={post["legendKey"]}>
          <span className={post["swatchInk3"]} /> Sources added this month
        </span>
        <span className={post["legendKey"]}>
          <span className={post["swatchInk2"]} /> Earlier editions
        </span>
      </div>
      <table className={post["chart"]}>
        <caption>Openings and coverage by edition</caption>
        <thead>
          <tr>
            <th scope="col">Edition</th>
            <th scope="col">Openings</th>
            <th scope="col" className={post["valueCell"]}>
              Coverage
            </th>
          </tr>
        </thead>
        <tbody>
          {editions.map((entry, index) => {
            const coverage = editionCoverage(entry).total.coverage;
            const current = entry.edition === edition.edition;
            return (
              <tr key={entry.edition} style={stagger(index)}>
                <th scope="row" className={post["rowLabel"]}>
                  {entry.monthLabel}
                  <span className={post["valueSub"]}>
                    {entry.sourceCount} sources
                  </span>
                </th>
                <td className={post["barCell"]}>
                  <span className={post["track"]}>
                    {current ? (
                      <>
                        <Bar value={growth.matchedAfter} max={max} />
                        <Bar
                          value={growth.addedOpenings}
                          max={max}
                          tone="ink-3"
                        />
                      </>
                    ) : (
                      <Bar value={entry.openings} max={max} tone="ink-2" />
                    )}
                  </span>
                </td>
                <td className={post["valueCell"]}>
                  {number(entry.openings)}
                  <span className={post["valueSub"]}>
                    {current
                      ? `${number(growth.addedOpenings)} at new sources`
                      : percent(coverage)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Figure>
  );
}

function CoverageFigure({
  n,
  now,
  before,
  previousLabel,
  monthLabel,
}: {
  n: number;
  now: MarketCoverage;
  before: MarketCoverage;
  previousLabel: string;
  monthLabel: string;
}) {
  const rows = now.groups
    .map((group) => ({
      ...group,
      before:
        before.groups.find((entry) => entry.id === group.id)?.coverage ?? 0,
    }))
    .sort((left, right) => (right.coverage ?? 0) - (left.coverage ?? 0));
  const max = Math.max(
    ...rows.flatMap((row) => [row.coverage ?? 0, row.before]),
  );
  return (
    <Figure
      n={n}
      title="Share of each industry's expected openings we counted"
      caption={
        <>
          Openings counted per opening the BLS benchmark implies for the region,
          by industry group, {previousLabel} against {monthLabel}. Zero means we
          read no source in that group yet.
          <Footnote n={1} />
        </>
      }
    >
      <div className={post["legend"]} aria-hidden="true">
        <span className={post["legendKey"]}>
          <span className={post["swatchInk3"]} /> {previousLabel} (upper bar)
        </span>
        <span className={post["legendKey"]}>
          <span className={post["swatch"]} /> {monthLabel} (lower bar)
        </span>
      </div>
      <table className={post["chart"]}>
        <caption>Coverage by industry group</caption>
        <thead>
          <tr>
            <th scope="col">Industry group</th>
            <th scope="col">Coverage</th>
            <th scope="col" className={post["valueCell"]}>
              Then → now
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id} style={stagger(index)}>
              <th scope="row" className={post["rowLabel"]}>
                {row.label}
                <span className={post["valueSub"]}>
                  {number(row.postings)} of ~{number(row.expectedOpenings)}
                </span>
              </th>
              <td className={post["barCell"]}>
                <span className={post["pair"]}>
                  <span className={post["track"]}>
                    <Bar value={row.before} max={max} tone="ink-3" />
                  </span>
                  <span className={post["track"]}>
                    <Bar value={row.coverage ?? 0} max={max} />
                  </span>
                </span>
              </td>
              <td className={post["valueCell"]}>
                {percent(row.before)} → {percent(row.coverage)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  );
}

function LikeForLikeFigure({
  n,
  growth,
  monthLabel,
}: {
  n: number;
  growth: EditionGrowth;
  monthLabel: string;
}) {
  const max = Math.max(
    ...growth.matched.flatMap((row) => [row.before, row.after]),
  );
  return (
    <Figure
      n={n}
      title={`Openings at the ${growth.matched.length} sources read in both editions`}
      caption={
        <>
          Each row is one source, {growth.previous.monthLabel} (upper, grey bar)
          against {monthLabel} (lower, dark bar), largest now first. Together
          they went from {number(growth.matchedBefore)} to{" "}
          {number(growth.matchedAfter)}.
          <Footnote n={2} />
        </>
      }
    >
      <table className={post["chart"]}>
        <caption>Like-for-like openings by source</caption>
        <thead>
          <tr>
            <th scope="col">Source</th>
            <th scope="col">Openings</th>
            <th scope="col" className={post["valueCell"]}>
              Change
            </th>
          </tr>
        </thead>
        <tbody>
          {growth.matched.map((row, index) => {
            const delta = change(row.before, row.after);
            return (
              <tr key={row.key} style={stagger(index)}>
                <th scope="row" className={post["rowLabel"]}>
                  {row.key}
                </th>
                <td className={post["barCell"]}>
                  <span className={post["pair"]}>
                    <span className={post["track"]}>
                      <Bar value={row.before} max={max} tone="ink-3" />
                    </span>
                    <span className={post["track"]}>
                      <Bar value={row.after} max={max} />
                    </span>
                  </span>
                </td>
                <td className={post["valueCell"]}>
                  <span
                    className={
                      delta !== null && delta > 0 ? post["up"] : post["down"]
                    }
                  >
                    {signedPercent(delta)}
                  </span>
                  <span className={post["valueSub"]}>
                    {number(row.before)} → {number(row.after)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Figure>
  );
}

function SimpleBars({
  rows,
  total,
  caption,
}: {
  rows: readonly { label: string; count: number }[];
  total: number;
  caption: string;
}) {
  const max = Math.max(...rows.map((row) => row.count));
  return (
    <table className={post["chart"]}>
      <caption>{caption}</caption>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.label} style={stagger(index)}>
            <th scope="row" className={post["rowLabel"]}>
              {row.label}
            </th>
            <td className={post["barCell"]}>
              <span className={post["track"]}>
                <Bar value={row.count} max={max} />
              </span>
            </td>
            <td className={post["valueCell"]}>
              {number(row.count)}
              <span className={post["valueSub"]}>
                {share(row.count, total)}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PayFigure({ n, edition }: { n: number; edition: JobsEdition }) {
  const earlier = JOBS_EDITIONS.filter(
    (entry) => entry.edition < edition.edition,
  );
  const comparable = earlier.filter((entry) => samePayBasis(entry, edition));
  const editions = [edition, ...comparable].reverse();
  const shares = editions.map((entry) => entry.pay.listed / entry.openings);
  const max = Math.max(...shares);
  return (
    <Figure
      n={n}
      title="Share of listings that published a pay range"
      caption={
        <>
          Listings with an employer-stated pay range, as a share of each
          edition&rsquo;s openings. Ranges a job board estimated are left out.
          {comparable.length < earlier.length
            ? " Some earlier editions counted only pay from the hiring system’s pay field, so they are not shown."
            : null}
          <Footnote n={3} />
        </>
      }
    >
      <table className={post["chart"]}>
        <caption>Listings with published pay by edition</caption>
        <tbody>
          {editions.map((entry, index) => (
            <tr key={entry.edition} style={stagger(index)}>
              <th scope="row" className={post["rowLabel"]}>
                {entry.monthLabel}
              </th>
              <td className={post["barCell"]}>
                <span className={post["track"]}>
                  <Bar
                    value={shares[index]!}
                    max={max}
                    tone={entry.edition === edition.edition ? "ink" : "ink-2"}
                  />
                </span>
              </td>
              <td className={post["valueCell"]}>
                {percent(shares[index]!)}
                <span className={post["valueSub"]}>
                  {number(entry.pay.listed)} listings
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  );
}

function AgeFigure({ n, edition }: { n: number; edition: JobsEdition }) {
  const age = edition.listingAge;
  const dated = edition.openings - age.unknown;
  const parts = [
    {
      label: "A week or newer",
      count: age.withinWeek,
      color: "var(--color-ink)",
    },
    {
      label: "8 to 30 days",
      count: age.withinMonth,
      color: "var(--color-ink-2)",
    },
    {
      label: "Over 30 days",
      count: age.overMonth,
      color: "var(--color-ink-3)",
    },
  ];
  return (
    <Figure
      n={n}
      title="How long listings had been up when we checked"
      caption={
        <>
          {number(dated)} of {number(edition.openings)} listings stated when
          they were posted; the rest are left out of this figure.
          <Footnote n={4} />
        </>
      }
    >
      <div className={post["legend"]} aria-hidden="true">
        {parts.map((part) => (
          <span key={part.label} className={post["legendKey"]}>
            <span
              className={post["swatch"]}
              style={{ background: part.color }}
            />
            {part.label} {share(part.count, dated)}
          </span>
        ))}
      </div>
      <div
        className={post["stack"]}
        role="img"
        aria-label={parts
          .map((part) => `${part.label}: ${share(part.count, dated)}`)
          .join(", ")}
      >
        {parts.map((part, index) => (
          <span
            key={part.label}
            style={{
              ...stagger(index),
              width: `${(part.count / Math.max(dated, 1)) * 100}%`,
              background: part.color,
            }}
          >
            {share(part.count, dated)}
          </span>
        ))}
      </div>
    </Figure>
  );
}

/* ---- Scope note ----------------------------------------------------------- */

function EditionScope({
  edition,
  notComparableWith,
  growth,
}: {
  edition: JobsEdition;
  notComparableWith?: JobsEdition | undefined;
  growth: EditionGrowth | null;
}) {
  const excluded = edition.excludedSources ?? [];
  if (excluded.length === 0 && !notComparableWith) {
    return null;
  }
  const excludedTotal = excluded.reduce((sum, row) => sum + row.openings, 0);
  const excludedNames = excluded.map(
    (row) => `${row.openings} from ${row.organization}`,
  );
  return (
    <section className={post["note"]} aria-label="Scope of this edition">
      {notComparableWith ? (
        <p>
          <strong>
            Not comparable with the {notComparableWith.monthLabel} edition.
          </strong>{" "}
          That edition counted {number(notComparableWith.openings)} openings
          from {notComparableWith.sourceCount} sources; this one counts{" "}
          {number(edition.openings)} from {edition.sourceCount}. The two
          editions read different sets of sources, so differences between their
          headline figures reflect what we collected, not a change in regional
          hiring.
          {growth && growth.matched.length > 0 ? (
            <>
              {" "}
              <a href={`#${SECTION_IDS.likeForLike}`}>Section 2</a> compares
              only the {growth.matched.length} sources both editions read.
            </>
          ) : null}
        </p>
      ) : null}
      {excluded.length > 0 ? (
        <p>
          <strong>{number(excludedTotal)} openings left out.</strong> The
          snapshot also held {listPhrase(excludedNames)}. Those job
          boards&rsquo; robots.txt files disallow the pages we read, so we
          stopped reading them on {formatReportDay(excluded[0]!.pausedOn)} and
          took down what they had published. This edition leaves them out, and
          every figure on this page and in the CSV excludes them. The same
          employers&rsquo; openings from other sources stay in.
        </p>
      ) : null}
    </section>
  );
}

/* ---- Findings ------------------------------------------------------------- */

/** The industry group whose coverage rose most since the last edition. */
function biggestCoverageGain(
  now: MarketCoverage,
  before: MarketCoverage,
): { group: MarketCoverage["groups"][number]; was: number } | null {
  let best:
    | { group: MarketCoverage["groups"][number]; was: number; gain: number }
    | undefined;
  for (const group of now.groups) {
    const was =
      before.groups.find((entry) => entry.id === group.id)?.coverage ?? 0;
    const gain = (group.coverage ?? 0) - was;
    if (best === undefined || gain > best.gain) {
      best = { group, was, gain };
    }
  }
  return best && best.gain > 0.02 ? { group: best.group, was: best.was } : null;
}

function findingsFor(
  edition: JobsEdition,
  growth: EditionGrowth | null,
  coverageNow: MarketCoverage,
  coverageBefore: MarketCoverage | null,
): ReactNode[] {
  const findings: ReactNode[] = [];
  const nowOneIn = oneIn(coverageNow.total.coverage);
  const [topSector] = edition.sectors;
  const { salaried } = edition.pay;
  const dated = edition.openings - edition.listingAge.unknown;

  if (growth && coverageBefore) {
    const beforeOneIn = oneIn(coverageBefore.total.coverage);
    findings.push(
      <>
        <strong>
          Openings counted grew{" "}
          {times(edition.openings, growth.previous.openings)} in a month.
        </strong>{" "}
        This edition counts {number(edition.openings)} openings at{" "}
        {edition.employerCount} employers, against{" "}
        {number(growth.previous.openings)} in {growth.previous.monthLabel}.
        {nowOneIn && beforeOneIn
          ? ` That is about one in every ${nowOneIn} openings in the eight-county region, up from one in ${beforeOneIn}.`
          : null}
      </>,
    );
    const [firstAdded, secondAdded] = growth.added;
    if (growth.added.length > 0) {
      findings.push(
        <>
          <strong>
            {share(growth.addedOpenings, edition.openings)} of this
            month&rsquo;s openings come from {growth.added.length} new sources.
          </strong>{" "}
          {firstAdded && secondAdded
            ? `The largest are ${firstAdded.key} (${number(firstAdded.count)}) and ${secondAdded.key} (${number(secondAdded.count)}).`
            : null}
        </>,
      );
    }
    const delta = change(growth.matchedBefore, growth.matchedAfter);
    findings.push(
      <>
        <strong>
          On the {growth.matched.length} sources read in both months, openings{" "}
          {delta !== null && Math.abs(delta) < 0.05
            ? "held roughly steady"
            : delta !== null && delta > 0
              ? "rose"
              : "fell"}{" "}
          ({signedPercent(delta)}).
        </strong>{" "}
        {growth.grew} rose, {growth.held} held, and {growth.fell} fell.
      </>,
    );
    const biggestGain = biggestCoverageGain(coverageNow, coverageBefore);
    if (biggestGain) {
      const { was } = biggestGain;
      findings.push(
        <>
          <strong>
            Coverage of {biggestGain.group.label.toLowerCase()} rose from{" "}
            {percent(was)} to {percent(biggestGain.group.coverage)}.
          </strong>{" "}
          We count {number(biggestGain.group.postings)} of the roughly{" "}
          {number(biggestGain.group.expectedOpenings)} openings the benchmark
          implies.
        </>,
      );
    }
    const payBefore = growth.payShareBefore;
    const payNow = edition.pay.listed / edition.openings;
    findings.push(
      <>
        <strong>
          {share(edition.pay.listed, edition.openings)} of listings published
          pay.
        </strong>{" "}
        {payBefore === null
          ? `This edition also counts pay stated only in a posting’s text, so its share does not compare with ${growth.previous.monthLabel}.`
          : `${payNow > payBefore ? "Up" : "Down"} from ${percent(payBefore)} in ${growth.previous.monthLabel}.`}
        {salaried.count > 0
          ? ` The median salaried range ran ${dollars(salaried.medianLow)} to ${dollars(salaried.medianHigh)}.`
          : null}
      </>,
    );
  } else {
    findings.push(
      <>
        <strong>
          {number(edition.openings)} openings at {edition.employerCount}{" "}
          employers.
        </strong>
        {nowOneIn
          ? ` About one in every ${nowOneIn} openings the BLS benchmark implies for the region.`
          : null}
      </>,
    );
    if (topSector) {
      findings.push(
        <>
          <strong>{sectorLabel(topSector.key)} leads</strong> with{" "}
          {number(topSector.count)} openings (
          {share(topSector.count, edition.openings)}).
        </>,
      );
    }
    findings.push(
      <>
        <strong>
          {share(edition.pay.listed, edition.openings)} of listings published
          pay.
        </strong>
        {salaried.count > 0
          ? ` The median salaried range ran ${dollars(salaried.medianLow)} to ${dollars(salaried.medianHigh)}.`
          : null}
      </>,
    );
  }
  if (dated > 0) {
    findings.push(
      <>
        <strong>
          {share(edition.listingAge.overMonth, dated)} of dated listings had
          been up more than 30 days
        </strong>{" "}
        when checked; {share(edition.listingAge.withinWeek, dated)} were a week
        old or newer.
      </>,
    );
  }
  return findings;
}

/* ---- Full-width bands ----------------------------------------------------- */

/** The month's biggest coverage gain, set large between sections. */
function ShiftBand({
  now,
  before,
}: {
  now: MarketCoverage;
  before: MarketCoverage;
}) {
  const gain = biggestCoverageGain(now, before);
  if (!gain) {
    return null;
  }
  const { group, was } = gain;
  const coverage = group.coverage ?? 0;
  const bars = [
    { label: "Then", value: was },
    { label: "Now", value: coverage },
  ];
  return (
    <aside
      className={post["shiftBand"]}
      aria-label="Largest coverage gain this month"
    >
      <div className={post["shiftInner"]}>
        <p className={post["shiftNumber"]}>
          <span className={post["shiftValue"]}>{percent(coverage)}</span>
          <span className={post["shiftLabel"]}>
            of expected {group.label.toLowerCase()} openings in view, up from{" "}
            {percent(was)}
          </span>
        </p>
        <div className={post["shiftText"]}>
          <p className={post["shiftStatement"]}>
            {group.label} had the largest coverage gain this month.
          </p>
          <p className={post["shiftBody"]}>
            We count {number(group.postings)} of the roughly{" "}
            {number(group.expectedOpenings)} openings the benchmark implies for
            the region.
          </p>
          <div className={post["shiftBars"]} aria-hidden="true" data-reveal>
            {bars.map((bar, index) => (
              <div key={bar.label} className={post["shiftBar"]}>
                <span>{bar.label}</span>
                <span className={post["shiftTrack"]}>
                  <span
                    style={{
                      ...stagger(index),
                      width: `${Math.max((bar.value / Math.max(coverage, 0.0001)) * 100, 1)}%`,
                    }}
                  />
                </span>
                <span>{percent(bar.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Every edition so far as rising columns, oldest first. */
function EditionsBand({
  edition,
  likeForLike,
}: {
  edition: JobsEdition;
  /** Whether this page has a like-for-like section to point to. */
  likeForLike: boolean;
}) {
  const editions = JOBS_EDITIONS.filter(
    (entry) => entry.edition <= edition.edition,
  ).sort((left, right) => left.edition.localeCompare(right.edition));
  if (editions.length < 2) {
    return null;
  }
  const max = Math.max(...editions.map((entry) => entry.openings));
  return (
    <section
      className={post["editionsBand"]}
      aria-labelledby="editions-band-title"
    >
      <div className={post["editionsInner"]}>
        <div className={post["editionsIntro"]}>
          <h2 id="editions-band-title" className={post["editionsTitle"]}>
            Openings in each edition
          </h2>
          <p className={post["editionsNote"]}>
            Each edition reads more sources than the one before, so most of this
            rise is coverage.
            {likeForLike ? (
              <>
                {" "}
                The{" "}
                <a href={`#${SECTION_IDS.likeForLike}`}>
                  like-for-like section
                </a>{" "}
                compares hiring on the same sources.
              </>
            ) : null}
          </p>
        </div>
        <ol className={post["editionsChart"]} data-reveal>
          {editions.map((entry, index) => {
            const current = entry.edition === edition.edition;
            const ratio = oneIn(editionCoverage(entry).total.coverage);
            const body = (
              <>
                <span className={post["editionPlot"]}>
                  <span className={post["editionValue"]}>
                    {number(entry.openings)}
                  </span>
                  <span
                    className={post["editionBar"]}
                    style={{ "--h": entry.openings / max } as CSSProperties}
                  />
                </span>
                <span className={post["editionMonth"]}>
                  {entry.monthLabel}
                  {current ? " · this edition" : ""}
                </span>
                <span className={post["editionSub"]}>
                  {ratio
                    ? `1 in ${ratio} regional openings in view`
                    : `${entry.sourceCount} sources`}
                </span>
              </>
            );
            return (
              <li
                key={entry.edition}
                style={stagger(index)}
                data-current={current || undefined}
              >
                {current ? (
                  <div className={post["editionColumn"]}>{body}</div>
                ) : (
                  <Link
                    className={post["editionColumn"]}
                    href={jobsEditionPath(entry.edition)}
                  >
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ---- Page ----------------------------------------------------------------- */

export function JobsEditionReport({
  edition,
  notComparableWith,
  latest = false,
  after = null,
}: {
  edition: JobsEdition;
  /** An earlier edition whose figures must not be read as a trend. */
  notComparableWith?: JobsEdition | null | undefined;
  /** Rendered at /reports/buffalo-jobs, the address of the newest edition. */
  latest?: boolean;
  /** Sections after the method, such as the list of past editions. */
  after?: ReactNode;
}) {
  const url = reportUrl(edition, latest);
  const growth = editionGrowth(edition, JOBS_EDITIONS);
  const coverageNow = editionCoverage(edition);
  const coverageBefore = growth ? editionCoverage(growth.previous) : null;
  const nowOneIn = oneIn(coverageNow.total.coverage);
  const topTen = edition.employers.reduce((sum, row) => sum + row.count, 0);
  const [first, second] = edition.employers;
  const leadingPair = (first?.count ?? 0) + (second?.count ?? 0);
  const age = edition.listingAge;
  const dated = edition.openings - age.unknown;
  const knownWorkMode =
    edition.openings - countOf(edition.workModes, "unknown");
  const knownEmploymentType =
    edition.openings - countOf(edition.employmentTypes, "unknown");
  const { salaried, hourly } = edition.pay;
  const cite = citation(edition);
  const findings = findingsFor(edition, growth, coverageNow, coverageBefore);

  const toc = [
    [SECTION_IDS.findings, "Key findings"],
    ...(growth
      ? ([
          [SECTION_IDS.coverage, "How much of the market we see"],
          [SECTION_IDS.likeForLike, "Like for like"],
        ] as const)
      : []),
    [SECTION_IDS.employers, "Who is hiring"],
    [SECTION_IDS.pay, "Published pay"],
    [SECTION_IDS.age, "How long listings had been up"],
    [SECTION_IDS.unstated, "What listings leave unsaid"],
    [SECTION_IDS.sources, "Where the listings came from"],
    [SECTION_IDS.method, "Method and limits"],
    [SECTION_IDS.cite, "Data and citation"],
  ] as const;
  let section = 0;
  const nextSection = () => String(++section).padStart(2, "0");
  let figure = 0;
  const nextFigure = () => ++figure;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Report",
        headline: `Buffalo jobs report: ${edition.monthLabel}`,
        alternativeHeadline: latest
          ? latestTitle(edition)
          : reportTitle(edition),
        datePublished: edition.publishedOn,
        dateModified: edition.rebuiltOn,
        reportNumber: edition.edition,
        url,
        author: BUFFALO_PROJECTS_ORGANIZATION,
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        isAccessibleForFree: true,
        license: JOBS_DATA_LICENSE_URL,
        spatialCoverage: WESTERN_NEW_YORK,
      },
      {
        "@type": "Dataset",
        name: `Buffalo and Western New York current job openings, ${edition.monthLabel}`,
        description: `${edition.openings} current job openings from ${edition.employerCount} Buffalo and Western New York employers, checked at ${edition.sourceCount} credited sources ${checkedWindow(edition)}. Each row names its employer, location, published pay, evidence basis, and source.`,
        url,
        keywords: [
          "Buffalo jobs",
          "Western New York jobs",
          "job openings",
          "labor market",
        ],
        license: JOBS_DATA_LICENSE_URL,
        isAccessibleForFree: true,
        temporalCoverage: `${edition.checkedFrom}/${edition.checkedThrough}`,
        spatialCoverage: WESTERN_NEW_YORK,
        dateModified: edition.rebuiltOn,
        creator: BUFFALO_PROJECTS_ORGANIZATION,
        measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_URL}${csvPath(edition)}`,
        },
      },
    ],
  };

  const dek = growth
    ? `We counted ${number(edition.openings)} open jobs at ${edition.employerCount} Western New York employers ${checkedWindow(edition)}: ${times(edition.openings, growth.previous.openings)} the ${growth.previous.monthLabel} edition${nowOneIn ? `, and about one in every ${nowOneIn} openings in the region` : ""}.`
    : `We counted ${number(edition.openings)} open jobs at ${edition.employerCount} Western New York employers ${checkedWindow(edition)}, each checked at one of ${edition.sourceCount} credited sources.`;

  const likeForLike = growth
    ? change(growth.matchedBefore, growth.matchedAfter)
    : null;
  const hero: { label: string; value: string; delta: string | null }[] = [
    growth && likeForLike !== null
      ? {
          value: signedPercent(likeForLike),
          label: `openings on the ${growth.matched.length} sources read in both editions`,
          delta: `${number(growth.matchedBefore)} → ${number(growth.matchedAfter)}`,
        }
      : {
          value: number(edition.openings),
          label: "current openings counted",
          delta: null,
        },
    {
      value: nowOneIn
        ? `1 in ${nowOneIn}`
        : percent(coverageNow.total.coverage),
      label: "of the region's expected openings in view",
      delta:
        coverageBefore && oneIn(coverageBefore.total.coverage)
          ? `from 1 in ${oneIn(coverageBefore.total.coverage)}`
          : null,
    },
    {
      value: String(edition.employerCount),
      label: `employers, at ${edition.sourceCount} sources`,
      delta: growth ? `+${growth.added.length} sources this month` : null,
    },
    {
      value: share(edition.pay.listed, edition.openings),
      label: "of listings publish pay",
      delta:
        growth && growth.payShareBefore !== null
          ? `from ${percent(growth.payShareBefore)}`
          : null,
    },
  ];
  const openings = number(edition.openings);

  return (
    <DetailPage
      trail={[
        { label: "Buffalo Projects", href: "/" },
        { label: "Reports", href: "/reports" },
        { label: `Buffalo jobs report, ${edition.monthLabel}` },
      ]}
    >
      <article className={post["paper"]} data-report suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: MOTION_GATE }} />
        <ReportMotion />
        <div className={post["progress"]} aria-hidden="true" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
        <div className={post["masthead"]}>
          <div className={post["mastInner"]}>
            <p className={post["kicker"]}>
              <Link href={JOBS_EDITIONS_PATH} className={post["kickerTag"]}>
                Buffalo jobs report
              </Link>
              <span>Labor market</span>
              <span aria-hidden="true">·</span>
              <span>Edition {edition.edition}</span>
            </p>
            <DetailHead title={`Buffalo jobs report: ${edition.monthLabel}`}>
              <div className={post["bigRow"]}>
                <p className={post["bigNumber"]}>
                  <span className={post["srOnly"]}>{openings}</span>
                  <span className={post["digits"]} aria-hidden="true">
                    {[...openings].map((char, index) => (
                      <span key={index} style={stagger(index)}>
                        {char}
                      </span>
                    ))}
                  </span>
                </p>
                <div className={post["bigCaption"]}>
                  <p className={post["bigLabel"]}>
                    open jobs in Western New York, checked at the source{" "}
                    {checkedWindow(edition)}
                  </p>
                </div>
              </div>
              <div className={post["dekRow"]}>
                <p className={post["dek"]}>{dek}</p>
                <div className={post["metaColumn"]}>
                  <dl className={post["byline"]}>
                    <div className={post["bylineItem"]}>
                      <dt>Published</dt>
                      <dd>
                        <time dateTime={edition.publishedOn}>
                          {formatReportDay(edition.publishedOn)}
                        </time>
                      </dd>
                    </div>
                    <div className={post["bylineItem"]}>
                      <dt>Data as of</dt>
                      <dd>{formatReportDay(edition.snapshotGeneratedAt)}</dd>
                    </div>
                    <div className={post["bylineItem"]}>
                      <dt>Author</dt>
                      <dd>Buffalo Projects</dd>
                    </div>
                    <div className={post["bylineItem"]}>
                      <dt>License</dt>
                      <dd>
                        <a href={JOBS_DATA_LICENSE_URL} rel="license">
                          CC BY 4.0
                        </a>
                      </dd>
                    </div>
                  </dl>
                  <div className={post["actions"]}>
                    <ButtonLink href={csvPath(edition)} download>
                      Download all {openings} rows as CSV
                    </ButtonLink>
                    <ButtonLink
                      variant="secondary"
                      href={`#${SECTION_IDS.cite}`}
                    >
                      Cite this report
                    </ButtonLink>
                  </div>
                </div>
              </div>
            </DetailHead>
          </div>
        </div>

        <section className={post["hero"]} aria-label="Edition totals">
          <div className={post["heroGrid"]}>
            {hero.map((stat) => (
              <div key={stat.label} className={post["heroStat"]}>
                <span className={post["heroValue"]}>{stat.value}</span>
                <span className={post["heroLabel"]}>{stat.label}</span>
                {stat.delta ? (
                  <span className={post["heroDelta"]}>{stat.delta}</span>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section
          className={post["findingsBand"]}
          aria-labelledby={SECTION_IDS.findings}
        >
          <div className={post["findingsInner"]}>
            <h2 id={SECTION_IDS.findings} className={post["findingsTitle"]}>
              Key findings
            </h2>
            <ol className={post["findingsList"]}>
              {findings.map((finding, index) => (
                <li key={index}>
                  <span className={post["findingNumber"]} aria-hidden="true">
                    {index + 1}
                  </span>
                  <p>{finding}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className={post["layout"]}>
          <nav className={post["toc"]} aria-label="Contents" data-toc>
            <p className={post["tocTitle"]}>Contents</p>
            <ol>
              {toc.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`}>{label}</a>
                </li>
              ))}
            </ol>
          </nav>

          <div className={post["body"]}>
            <ReportCorrections publishedOn={edition.publishedOn} />

            <EditionScope
              edition={edition}
              notComparableWith={notComparableWith ?? undefined}
              growth={growth}
            />

            {growth && coverageBefore ? (
              <>
                <section aria-labelledby={SECTION_IDS.coverage}>
                  <h2 id={SECTION_IDS.coverage}>
                    <span className={post["sectionNumber"]}>
                      {nextSection()}
                    </span>
                    How much of the market we see
                  </h2>
                  <p>
                    We compare each edition with the openings federal statistics
                    imply for Erie, Niagara, and the six surrounding counties:
                    about {number(coverageNow.total.expectedOpenings)} at any
                    moment.
                    <Footnote n={1} /> In {edition.monthLabel} we counted{" "}
                    {number(edition.openings)} of them, or{" "}
                    {percent(coverageNow.total.coverage)}. In{" "}
                    {growth.previous.monthLabel} it was{" "}
                    {percent(coverageBefore.total.coverage)}.
                  </p>
                  <p>
                    Almost all of that growth is new sources.{" "}
                    {growth.added.length} employers and boards we did not read
                    in {growth.previous.monthLabel} added{" "}
                    {number(growth.addedOpenings)} openings this month
                    {growth.added.length > 0
                      ? `, led by ${listPhrase(
                          growth.added
                            .slice(0, 4)
                            .map((row) => `${row.key} (${number(row.count)})`),
                        )}`
                      : ""}
                    .
                    {growth.dropped.length > 0
                      ? ` ${growth.dropped.length} sources from ${growth.previous.monthLabel} are missing this month, with ${number(growth.droppedOpenings)} openings.`
                      : ` No source from ${growth.previous.monthLabel} dropped out.`}
                  </p>
                  <EditionsFigure
                    n={nextFigure()}
                    edition={edition}
                    growth={growth}
                  />
                  <p>
                    The gain is uneven by industry. Where we added large
                    employers, coverage moved by many points; where we still
                    read no source, it stays at zero, and those are the gaps the
                    next editions target.
                  </p>
                  <CoverageFigure
                    n={nextFigure()}
                    now={coverageNow}
                    before={coverageBefore}
                    previousLabel={growth.previous.monthLabel}
                    monthLabel={edition.monthLabel}
                  />
                </section>

                <section aria-labelledby={SECTION_IDS.likeForLike}>
                  <h2 id={SECTION_IDS.likeForLike}>
                    <span className={post["sectionNumber"]}>
                      {nextSection()}
                    </span>
                    Like for like: the sources read in both months
                  </h2>
                  <p>
                    Because the headline count grows with every source we add,
                    it cannot say whether employers are hiring more. The{" "}
                    {growth.matched.length} sources read in both{" "}
                    {growth.previous.monthLabel} and {edition.monthLabel} can.
                    They listed {number(growth.matchedAfter)} openings, against{" "}
                    {number(growth.matchedBefore)} a month earlier (
                    {signedPercent(
                      change(growth.matchedBefore, growth.matchedAfter),
                    )}
                    ). {growth.grew} of them rose, {growth.held} held, and{" "}
                    {growth.fell} fell.
                  </p>
                  <LikeForLikeFigure
                    n={nextFigure()}
                    growth={growth}
                    monthLabel={edition.monthLabel}
                  />
                  <p>
                    A single source can move this figure. Job boards that list
                    several employers swing more than one employer&rsquo;s
                    career site, and the CSV lets anyone recompute the
                    comparison with or without them.
                  </p>
                </section>
                <ShiftBand now={coverageNow} before={coverageBefore} />
              </>
            ) : null}

            <section aria-labelledby={SECTION_IDS.employers}>
              <h2 id={SECTION_IDS.employers}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                Who is hiring
              </h2>
              <p>
                {first && second
                  ? `${first.key} and ${second.key} together posted ${number(leadingPair)} openings, ${share(leadingPair, edition.openings)} of the edition. `
                  : null}
                The ten largest employers account for{" "}
                {share(topTen, edition.openings)}. That describes the collected
                inventory, not all hiring in the regional economy: a large
                employer with its own career site is easier to check completely
                than many small ones.
              </p>
              <table
                className={post["table"]}
                aria-label="Largest employers by openings"
              >
                <thead>
                  <tr>
                    <th scope="col" className={post["rank"]}>
                      #
                    </th>
                    <th scope="col">Employer</th>
                    <th scope="col" className={post["num"]}>
                      Openings
                    </th>
                    <th scope="col" className={post["num"]}>
                      Share
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {edition.employers.map((row, index) => (
                    <tr key={row.key} style={stagger(index)}>
                      <td className={post["rank"]}>{index + 1}</td>
                      <td>{row.key}</td>
                      <td className={post["num"]}>{number(row.count)}</td>
                      <td className={post["num"]}>
                        {share(row.count, edition.openings)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Figure
                n={nextFigure()}
                title="Openings by sector"
                caption="Each source is assigned the sector of its employer or board."
              >
                <SimpleBars
                  caption="Openings by sector"
                  total={edition.openings}
                  rows={edition.sectors.map((row) => ({
                    label: sectorLabel(row.key),
                    count: row.count,
                  }))}
                />
              </Figure>
            </section>

            <section aria-labelledby={SECTION_IDS.pay}>
              <h2 id={SECTION_IDS.pay}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                Published pay
              </h2>
              <p>
                {number(edition.pay.listed)} listings (
                {share(edition.pay.listed, edition.openings)}) published pay.
                {edition.pay.sources !== undefined &&
                edition.pay.sources < edition.sourceCount
                  ? ` All of them came from ${edition.pay.sources} of the ${edition.sourceCount} sources; postings from the other sources were collected without pay, so the share measures our collection more than employer practice.`
                  : null}
                {salaried.count > 0
                  ? ` Across ${number(salaried.count)} salaried ranges, the median low end was ${dollars(salaried.medianLow)} and the median high end was ${dollars(salaried.medianHigh)} a year.`
                  : null}
                {hourly.count > 0
                  ? ` Across ${number(hourly.count)} hourly ranges, the medians were ${dollars(hourly.medianLow, true)} and ${dollars(hourly.medianHigh, true)} an hour.`
                  : null}
              </p>
              <PayFigure n={nextFigure()} edition={edition} />
              <p>
                The medians cover only listings that published pay. New York has
                required a pay range on most job postings since September 2023,
                so a low share mostly means we do not yet read pay from every
                source.
              </p>
            </section>

            <section aria-labelledby={SECTION_IDS.age}>
              <h2 id={SECTION_IDS.age}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                How long listings had been up
              </h2>
              <p>
                {number(dated)} listings stated when they were posted. Of those,{" "}
                {number(age.withinWeek)} ({share(age.withinWeek, dated)}) were a
                week old or newer, {number(age.withinMonth)} (
                {share(age.withinMonth, dated)}) were 8 to 30 days old, and{" "}
                {number(age.overMonth)} ({share(age.overMonth, dated)}) had been
                up more than 30 days when checked. A long-running listing can be
                a hard-to-fill role, a standing requisition, or a posting the
                employer has not taken down.
              </p>
              <AgeFigure n={nextFigure()} edition={edition} />
            </section>

            <section aria-labelledby={SECTION_IDS.unstated}>
              <h2 id={SECTION_IDS.unstated}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                What listings leave unsaid
              </h2>
              <p>
                Work arrangement was stated for {number(knownWorkMode)} listings
                ({share(knownWorkMode, edition.openings)}):{" "}
                {number(countOf(edition.workModes, "onsite"))} on-site,{" "}
                {number(countOf(edition.workModes, "hybrid"))} hybrid, and{" "}
                {number(countOf(edition.workModes, "remote"))} remote.
                Employment type was stated for {number(knownEmploymentType)} (
                {share(knownEmploymentType, edition.openings)}), of which{" "}
                {number(countOf(edition.employmentTypes, "full_time"))} were
                full-time
                {countOf(edition.employmentTypes, "part_time") > 0
                  ? ` and ${number(countOf(edition.employmentTypes, "part_time"))} part-time`
                  : ""}
                . Buffalo Projects leaves the rest unknown instead of
                estimating.
              </p>
            </section>

            <section aria-labelledby={SECTION_IDS.sources}>
              <h2 id={SECTION_IDS.sources}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                Where the listings came from
              </h2>
              <p>
                Every opening is read from a source we credit by name.{" "}
                {share(
                  edition.sourceTiers.find(
                    (row) => row.key === "canonical-employer",
                  )?.count ?? 0,
                  edition.openings,
                )}{" "}
                came straight from employers&rsquo; own career sites.
              </p>
              <Figure
                n={nextFigure()}
                title="Openings by source type"
                caption="Employer career sites are read directly; boards list several employers."
              >
                <SimpleBars
                  caption="Openings by source type"
                  total={edition.openings}
                  rows={edition.sourceTiers.map((row) => ({
                    label: SOURCE_TIER_LABELS.get(row.key) ?? row.key,
                    count: row.count,
                  }))}
                />
              </Figure>
              {edition.carriedForward > 0 ? (
                <p>
                  {number(edition.carriedForward)} listings came from sources
                  whose final check failed. They are included because the same
                  source had confirmed them within the checking window, and each
                  row in the CSV marks this as{" "}
                  <code>retained-after-failure</code>.
                </p>
              ) : null}
            </section>

            <section aria-labelledby={SECTION_IDS.method}>
              <h2 id={SECTION_IDS.method}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                Method and limits
              </h2>
              <p>
                Each edition is frozen from one daily snapshot of the job
                listings on Buffalo Projects. This one uses the snapshot
                generated {formatReportDay(edition.snapshotGeneratedAt)},
                rebuilt on {formatReportDay(edition.rebuiltOn)} and published{" "}
                {formatReportDay(edition.publishedOn)}. Its figures do not
                change as the live listings update. An opening counts when it is
                current, names its employer, has a way to apply, and is located
                in Western New York; remote roles at local companies that can be
                done from anywhere in the US are left out.
              </p>
              <p>
                Listings can change after checking, sources can fail, and this
                is not a complete census of regional hiring. Read the{" "}
                <Link href="/methodology/jobs-and-events">
                  jobs and events methodology
                </Link>{" "}
                for how sources are chosen and checked, or search{" "}
                <Link href="/jobs">current openings</Link>.
              </p>
            </section>

            <section aria-labelledby={SECTION_IDS.cite}>
              <h2 id={SECTION_IDS.cite}>
                <span className={post["sectionNumber"]}>{nextSection()}</span>
                Data and citation
              </h2>
              <p>
                The figures and the{" "}
                <a href={csvPath(edition)} download>
                  full CSV of {number(edition.openings)} rows
                </a>{" "}
                are free to reuse under{" "}
                <a href={JOBS_DATA_LICENSE_URL} rel="license">
                  CC BY 4.0
                </a>
                , with credit to Buffalo Projects and a link to this edition.
                Cite the edition&rsquo;s fixed address, not the page that always
                shows the newest month.
              </p>
              <div className={post["cite"]}>
                <p className={post["citeLabel"]}>Suggested citation</p>
                <p className={post["citeText"]}>{cite.apa}</p>
                <pre className={post["bibtex"]} aria-label="BibTeX">
                  {cite.bibtex}
                </pre>
                <div className={post["actions"]}>
                  <CopyButton
                    text={cite.apa}
                    label="Copy citation"
                    variant="secondary"
                  />
                  <CopyButton
                    text={cite.bibtex}
                    label="Copy BibTeX"
                    variant="secondary"
                  />
                </div>
              </div>
            </section>

            <section className={post["footnotes"]} aria-label="Notes">
              <ol>
                <li id="fn-1" value={1}>
                  Expected openings are implied from Bureau of Labor Statistics
                  employment (Quarterly Census of Employment and Wages,{" "}
                  {coverageNow.employmentPeriod}, eight WNY counties) and the
                  national job openings rate for each industry (JOLTS,{" "}
                  {coverageNow.openingsPeriod}), as openings = jobs × rate ÷ (1
                  − rate). National rates stand in for regional ones, and some
                  groups borrow a broader industry&rsquo;s rate. Every edition
                  is read against the same benchmark, so coverage is comparable
                  across editions even though it is an estimate.
                </li>
                {growth ? (
                  <li id="fn-2" value={2}>
                    Sources are matched by the organization named in each
                    edition&rsquo;s CSV. A change is the difference between that
                    source&rsquo;s current listings in the two snapshots, not
                    openings created or filled during the month.
                  </li>
                ) : null}
                <li id="fn-3" value={3}>
                  Pay counts only ranges the employer stated. Salaried and
                  hourly medians are taken separately over the low and high ends
                  of each range.
                </li>
                <li id="fn-4" value={4}>
                  Age runs from the posted date the listing states to the moment
                  we checked it. Relative dates such as &ldquo;Posted 30+ days
                  ago&rdquo; count at their lower bound.
                </li>
              </ol>
            </section>

            <div className={post["archive"]}>{after}</div>
          </div>
        </div>

        <EditionsBand edition={edition} likeForLike={growth !== null} />
      </article>
    </DetailPage>
  );
}
