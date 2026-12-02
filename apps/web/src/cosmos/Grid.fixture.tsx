"use client";

import { NuqsAdapter } from "nuqs/adapters/react";

import { FixtureSection } from "./FixtureSection";

import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { Freshness, type FreshnessState } from "@/components/ui/Freshness";

type Column =
  | "role"
  | "employer"
  | "where"
  | "kind"
  | "pay"
  | "posted"
  | "confirmed";

const COLUMNS: readonly GridColumn<Column>[] = [
  {
    key: "role",
    header: "Role",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  { key: "employer", header: "Employer", width: "md", sortable: true },
  {
    key: "where",
    header: "Where",
    width: "sm",
    sortable: true,
    hideBelow: "lg",
  },
  { key: "kind", header: "Kind", width: "sm", hideBelow: "lg" },
  {
    key: "pay",
    header: "Pay",
    width: "md",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    phone: "side",
  },
  {
    key: "posted",
    header: "Posted",
    width: "xs",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    hideBelow: "md",
  },
  { key: "confirmed", header: "Confirmed", width: "sm" },
];

interface Opening {
  readonly slug: string;
  readonly title: string;
  readonly employer: string;
  readonly where: string;
  readonly kind: string;
  readonly pay: string | null;
  readonly annual: number | null;
  readonly posted: string;
  readonly postedDay: string;
  readonly state: FreshnessState;
}

// Real roles from the Amherst full-time page on the Oct 23 snapshot.
const OPENINGS: readonly Opening[] = [
  {
    slug: "elderwood-rn",
    title: "RN - Registered Nurse",
    employer: "Elderwood",
    where: "Amherst",
    kind: "Full-time",
    pay: "$38 - $44 an hour",
    annual: 79_040,
    posted: "Oct 23",
    postedDay: "2026-10-23",
    state: "new",
  },
  {
    slug: "chs-cdi",
    title:
      "Senior Clinical Documentation Improvement Specialist, Health Information Management",
    employer: "Catholic Health System of Western New York",
    where: "Amherst",
    kind: "Full-time",
    pay: "$83,200 - $124,800 a year",
    annual: 83_200,
    posted: "Oct 20",
    postedDay: "2026-10-20",
    state: "current",
  },
  {
    slug: "petco-salon",
    title: "Grooming Salon Manager",
    employer: "Petco",
    where: "Amherst",
    kind: "Full-time",
    pay: null,
    annual: null,
    posted: "Oct 14",
    postedDay: "2026-10-14",
    state: "stale",
  },
  {
    slug: "ub-analyst",
    title: "Research Data Analyst",
    employer: "University at Buffalo",
    where: "Amherst",
    kind: "Full-time",
    pay: "$62,000 - $70,000 a year",
    annual: 62_000,
    posted: "Oct 9",
    postedDay: "2026-10-09",
    state: "current",
  },
];

function row(opening: Opening): GridRow<Column> {
  return {
    id: opening.slug,
    label: `${opening.title} at ${opening.employer}`,
    href: `/jobs/${opening.slug}`,
    cells: {
      role: <a href={`/jobs/${opening.slug}`}>{opening.title}</a>,
      employer: opening.employer,
      where: opening.where,
      kind: opening.kind,
      pay: opening.pay ?? <span className="text-ink-3">Not posted</span>,
      posted: opening.posted,
      confirmed: (
        <span className="inline-flex items-center gap-2">
          <Freshness state={opening.state} size="sm" />
          {opening.state === "stale" ? "Oct 14" : "today"}
        </span>
      ),
    },
    sort: {
      role: opening.title,
      employer: opening.employer,
      where: opening.where,
      pay: opening.annual,
      posted: opening.postedDay,
    },
    actions: [
      {
        label: "Apply at source ↗",
        href: `https://example.com/${opening.slug}`,
        outbound: { goPath: null },
      },
    ],
  };
}

const ROWS: readonly GridRow<Column>[] = [
  ...OPENINGS.map(row),
  {
    id: "lakeside-nurse",
    label: "General Duty Nurse, 3 openings",
    cells: {
      role: "General Duty Nurse, 3 openings",
      employer: "Lakeside Health",
      where: "Amherst",
      kind: "Full-time",
      pay: "Varies",
      posted: "Oct 22",
      confirmed: "today",
    },
    rows: [1, 2, 3].map((index) => ({
      ...row({ ...OPENINGS[0]!, slug: `lakeside-nurse-${index}` }),
      label: `General Duty Nurse, opening ${index}`,
      cells: {
        ...row(OPENINGS[0]!).cells,
        role: (
          <a href={`/jobs/lakeside-nurse-${index}`}>
            Opening posted October {20 + index}
          </a>
        ),
        employer: "",
        where: "",
        kind: "",
      },
    })),
  },
];

/** Stands in for the server function: a short wait, then the record. */
async function peek(href: string) {
  await new Promise((resolve) => setTimeout(resolve, 400));
  return (
    <div className="grid gap-2">
      <h2 className="font-display text-title">{href}</h2>
      <p className="text-body text-ink-2">
        The role&apos;s pay, place, source check and posting open here.
      </p>
    </div>
  );
}

function GridStates() {
  return (
    <NuqsAdapter>
      <main className="grid gap-12 py-6">
        <header>
          <p className="eyebrow-strong">Patterns</p>
          <h1 className="mt-2 text-page font-medium">Grid</h1>
        </header>
        <FixtureSection
          title="Populated, with long titles and a folded group"
          note="J and K move, X ticks, Space opens the record beside the grid. Narrow the window: Where, Kind and Posted step aside, then rows go two lines under 768px."
        >
          <Grid
            label="Full-time jobs in Amherst"
            columns={COLUMNS}
            rows={ROWS}
            bulk={[{ kind: "copy-links", label: "Copy links" }]}
            numbered
            peek={peek}
            summary="7 of 312 openings in full"
          />
        </FixtureSection>
        <FixtureSection title="Empty">
          <Grid
            label="Full-time jobs in Clarence"
            columns={COLUMNS}
            rows={[]}
            empty={{
              title: "No full-time openings in Clarence right now",
              description: "We checked 214 sources at 6:12 AM.",
            }}
          />
        </FixtureSection>
        <FixtureSection title="Loading: the same columns, held">
          <Grid
            label="Full-time jobs, loading"
            columns={COLUMNS}
            rows={[]}
            numbered
            state={{ kind: "loading", rows: 5 }}
          />
        </FixtureSection>
        <FixtureSection title="Error">
          <Grid
            label="Full-time jobs, failed"
            columns={COLUMNS}
            rows={[]}
            state={{
              kind: "error",
              title: "Openings did not load",
              description: "The jobs index did not answer. Nothing was lost.",
              retry: () => window.location.reload(),
            }}
          />
        </FixtureSection>
      </main>
    </NuqsAdapter>
  );
}

export default <GridStates />;
