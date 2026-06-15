"use client";

import {
  AnimatePresence,
  m,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { BRAND_BLUE } from "@/data/buffalo-events";
import { DURATION, EASE } from "@/lib/animations";
import type { Target, TargetKind } from "@/lib/targets";

// The two temporal lanes the catalog reads in. 'Building toward' is the live
// set — anything upcoming, rolling, or undated-but-open. 'Past — make it count'
// is everything the corpus marks as over, kept visible (the work still
// counts), never presented as actionable.
type Lane = "building-toward" | "past";

const laneTabs: Array<{ id: Lane | "all"; label: string }> = [
  { id: "building-toward", label: "Building toward" },
  { id: "past", label: "Past — make it count" },
  { id: "all", label: "All" },
];

const kindFilters: Array<{ id: TargetKind | "all"; label: string }> = [
  { id: "all", label: "All kinds" },
  { id: "opportunity", label: "Opportunities" },
  { id: "event", label: "Events" },
];

const PRIORITY_RANK: Record<string, number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.02 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.enter, ease: EASE.out },
  },
};

/** A target is in the live lane unless the corpus marks it temporally past. */
function laneOf(target: Target): Lane {
  return target.temporal === "past" ? "past" : "building-toward";
}

function matchesLane(target: Target, lane: Lane | "all"): boolean {
  return lane === "all" || laneOf(target) === lane;
}

function matchesKind(target: Target, kind: TargetKind | "all"): boolean {
  return kind === "all" || target.kind === kind;
}

function matchesQuery(target: Target, query: string): boolean {
  if (!query.trim()) {
    return true;
  }
  const haystack = [
    target.name,
    target.host,
    target.blurb,
    target.when,
    target.kind,
    target.tags.join(" "),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query.trim().toLowerCase());
}

/** Live targets read most-actionable first (priority, then name); past targets
 * read by priority + name too — there is no reliable recency order across the
 * two corpora, and `when` is verbatim text, not a sortable date. */
function byPriorityThenName(a: Target, b: Target): number {
  const p = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  return p !== 0 ? p : a.name.localeCompare(b.name);
}

/** One-word temporal state for the right-hand label. */
function temporalLabel(target: Target): string {
  switch (target.temporal) {
    case "upcoming":
      return "Upcoming";
    case "rolling":
      return "Open now";
    case "past":
      return "Past";
    default:
      return "Open";
  }
}

function KindBadge({ kind }: { kind: TargetKind }) {
  const label = kind === "event" ? "Event" : "Opportunity";
  return (
    <span className="inline-flex shrink-0 items-center rounded-badge border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-foreground-tertiary">
      {label}
    </span>
  );
}

/**
 * The temporal rail — the catalog's version of the events date rail. Targets
 * carry no parseable date (only verbatim `when` text), so the rail shows the
 * temporal state as a small stamp. Live targets get the inked stamp; past ones
 * stay quiet.
 */
function TemporalRail({ target }: { target: Target }) {
  const live = target.temporal !== "past";
  const stamp =
    target.temporal === "rolling"
      ? "↻"
      : target.temporal === "upcoming"
        ? "→"
        : target.temporal === "past"
          ? "✓"
          : "·";
  return (
    <div
      className={`w-[52px] shrink-0 rounded-card px-1 py-1.5 text-center ${
        live && target.temporal !== "unknown"
          ? "bg-foreground text-background"
          : ""
      }`}
    >
      <span
        className={`block text-[10px] font-semibold uppercase tracking-[0.1em] ${
          live && target.temporal !== "unknown"
            ? "text-background/70"
            : "text-foreground-tertiary"
        }`}
      >
        {target.kind === "event" ? "ROOM" : "OPP"}
      </span>
      <span className="mt-0.5 block text-[21px] font-semibold leading-none">
        {stamp}
      </span>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  if (!value) {
    return null;
  }
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-foreground-tertiary">
        {label}
      </dt>
      <dd className="mt-0.5 text-[12.5px] leading-snug text-foreground-secondary">
        {value}
      </dd>
    </div>
  );
}

function TargetRow({ target, reduce }: { target: Target; reduce: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <m.article variants={itemVariants} className="border-t border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-card py-4 text-left transition-opacity outline-hidden active:opacity-70 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:gap-4"
      >
        <TemporalRail target={target} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[16px] font-semibold leading-tight tracking-tight text-foreground">
              {target.name}
            </h2>
            <KindBadge kind={target.kind} />
          </div>
          <p className="mt-1 truncate text-[12.5px] leading-snug text-foreground-tertiary">
            {target.when}
            {target.host ? <span className="px-1.5">·</span> : null}
            {target.host}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="hidden text-[11.5px] font-medium text-foreground-tertiary sm:inline">
            {temporalLabel(target)}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-foreground-tertiary transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <m.div
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{
              opacity: 1,
              height: "auto",
              transition: reduce
                ? { duration: DURATION.micro }
                : { duration: DURATION.enter, ease: EASE.out },
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: DURATION.micro } }
                : {
                    opacity: 0,
                    height: 0,
                    transition: { duration: DURATION.exit, ease: EASE.in },
                  }
            }
            className="overflow-hidden"
          >
            <div className="pb-5 pl-[64px] sm:pl-[112px]">
              {target.blurb ? (
                <p className="mb-4 max-w-[560px] text-[13px] leading-relaxed text-foreground-secondary">
                  {target.blurb}
                </p>
              ) : null}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                <Fact label="Host" value={target.host} />
                <Fact label="When" value={target.when} />
                <Fact label="Status" value={target.status} />
                {target.lastVerified && target.temporal !== "past" ? (
                  <Fact
                    label="Verified open"
                    value={`as of ${target.lastVerified}`}
                  />
                ) : null}
              </dl>
              {target.sourceUrl ? (
                <div className="mt-4">
                  <a
                    href={target.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-button border border-border px-2.5 text-xs font-medium text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
                  >
                    Source <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              ) : null}
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </m.article>
  );
}

interface Props {
  /** Normalized supply, temporal already computed from the server's `now`. */
  targets: Target[];
}

export function TargetsScreen({ targets }: Props) {
  const reduce = useReducedMotion() ?? false;
  const [lane, setLane] = useState<Lane | "all">("building-toward");
  const [kind, setKind] = useState<TargetKind | "all">("all");
  const [query, setQuery] = useState("");

  const sourceDomains = useMemo(() => {
    const domains = new Set(
      targets
        .map((t) => {
          try {
            return new URL(t.sourceUrl).hostname.replace(/^www\./, "");
          } catch {
            return null;
          }
        })
        .filter(Boolean),
    );
    return domains.size;
  }, [targets]);

  const filtered = useMemo(
    () =>
      targets
        .filter((t) => matchesLane(t, lane))
        .filter((t) => matchesKind(t, kind))
        .filter((t) => matchesQuery(t, query))
        .sort(byPriorityThenName),
    [targets, lane, kind, query],
  );

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto flex w-full max-w-[920px] flex-col gap-8 px-5 pb-16 pt-8 md:px-8 md:pt-12">
        <header>
          <div className="flex items-center gap-2 text-[14px] font-semibold tracking-tight text-foreground">
            Buffalo Projects
            <span
              aria-hidden
              className="inline-block h-[5px] w-[5px] rounded-full"
              style={{ backgroundColor: BRAND_BLUE }}
            />
          </div>
          <h1 className="mt-6 max-w-[760px] text-[40px] font-semibold leading-[1.0] tracking-tight text-foreground md:text-[60px]">
            Where your work can go next.
          </h1>
          <p className="mt-4 max-w-[560px] text-[14px] leading-relaxed text-foreground-secondary">
            Every grant, program, fellowship, competition, and builder room we
            could find across Western New York — in one list. Things you can
            still enter sit up top; rounds that already closed stay below so the
            work you did in them still counts.{" "}
            <span className="text-foreground-tertiary">
              {targets.length} targets · {sourceDomains} sources.
            </span>
          </p>
        </header>

        <section>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-1.5">
              {laneTabs.map((tab) => {
                const active = tab.id === lane;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLane(tab.id)}
                    className={`rounded-button px-3 py-1.5 text-[13px] font-medium transition-colors outline-hidden active:opacity-80 focus-visible:ring-2 focus-visible:ring-foreground/15 ${
                      active
                        ? "bg-foreground text-background"
                        : "text-foreground-secondary hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <label className="relative block w-full lg:w-[280px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-tertiary" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, host, tag..."
                className="h-9 w-full rounded-input border border-border bg-background pl-9 pr-3 text-[13px] text-foreground outline-hidden transition-colors placeholder:text-foreground-tertiary focus:border-border-hover focus:ring-2 focus:ring-foreground/15"
              />
            </label>
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {kindFilters.map((filter) => {
              const active = filter.id === kind;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setKind(filter.id)}
                  className={`shrink-0 rounded-badge border px-2.5 py-1 text-[11.5px] font-medium transition-colors outline-hidden active:opacity-80 focus-visible:ring-2 focus-visible:ring-foreground/15 ${
                    active
                      ? "border-border-hover bg-card text-foreground"
                      : "border-border text-foreground-tertiary hover:border-border-hover hover:text-foreground-secondary"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <m.div
            key={`${lane}-${kind}`}
            variants={listVariants}
            initial={reduce ? false : "hidden"}
            animate="show"
            className="mt-2"
          >
            {filtered.length > 0 ? (
              <>
                {filtered.map((target) => (
                  <TargetRow
                    key={`${target.kind}-${target.id}`}
                    target={target}
                    reduce={reduce}
                  />
                ))}
                <div className="border-t border-border" />
              </>
            ) : (
              <div className="border-t border-border py-10 text-center text-[13px] text-foreground-secondary">
                Nothing here matches.{" "}
                <span className="text-foreground-tertiary">
                  Try another lane or clear the search.
                </span>
              </div>
            )}
          </m.div>
        </section>

        <footer className="border-t border-border pt-6">
          <p className="max-w-[560px] text-[12px] leading-relaxed text-foreground-tertiary">
            A Buffalo Projects map of where builders can take their work.
            Eligibility and deadlines are quoted from each host as we found them
            — check the source before you act on one.
          </p>
        </footer>
      </section>
    </main>
  );
}
