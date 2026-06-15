"use client";

import {
  AnimatePresence,
  m,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { ClaimButton } from "./_components/ClaimCapture";
import { cadenceBucket, todayIso } from "./_components/shared";

import {
  BRAND_BLUE,
  ECOSYSTEM_GROUP_BY_ID,
  ROOMS,
  type EcosystemGroupId,
  type Room,
} from "@/data/buffalo-events";
import { DURATION, EASE } from "@/lib/animations";

type TimeTab = "upcoming" | "recurring" | "past" | "all";

const timeTabs: Array<{ id: TimeTab; label: string }> = [
  { id: "upcoming", label: "Upcoming" },
  { id: "recurring", label: "Recurring" },
  { id: "past", label: "Past" },
  { id: "all", label: "All" },
];

// A small, meaningful slice of the nine ecosystem groups — enough to steer the
// list without turning the filter bar into its own wall of labels.
const categoryFilters: Array<{ id: EcosystemGroupId | "all"; label: string }> =
  [
    { id: "all", label: "All kinds" },
    { id: "project-producing", label: "Project-producing" },
    { id: "student-founder-pipeline", label: "Student founder" },
    { id: "founder-build-room", label: "Founder rooms" },
    { id: "capital-investor-room", label: "Capital" },
    { id: "technical-community-room", label: "Technical" },
  ];

const priorityRank: Record<Room["priority"], number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};

const monthAbbrev = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const weekdayAbbrev = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

function matchesTimeTab(room: Room, tab: TimeTab, today: string): boolean {
  if (tab === "all") {
    return true;
  }
  return cadenceBucket(room, today) === tab;
}

function matchesCategory(
  room: Room,
  category: EcosystemGroupId | "all",
): boolean {
  return category === "all" || room.ecosystemGroup === category;
}

function matchesQuery(room: Room, query: string): boolean {
  if (!query.trim()) {
    return true;
  }
  const haystack = [
    room.name,
    room.eventFamily,
    room.type,
    room.host,
    room.venue,
    room.audience,
    room.dateOrCadence,
    ECOSYSTEM_GROUP_BY_ID[room.ecosystemGroup].label,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query.trim().toLowerCase());
}

function sortForTab(tab: TimeTab) {
  return (a: Room, b: Room): number => {
    // Upcoming reads soonest-first; past and the full map read most-recent
    // first; recurring rooms have no date, so fall back to priority + name.
    if (tab === "upcoming") {
      return (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999");
    }
    if (tab === "recurring") {
      const p = priorityRank[a.priority] - priorityRank[b.priority];
      return p !== 0 ? p : a.name.localeCompare(b.name);
    }
    return (b.startDate ?? "").localeCompare(a.startDate ?? "");
  };
}

function stateLabel(room: Room, today: string): string {
  const bucket = cadenceBucket(room, today);
  if (bucket === "recurring") {
    return "Recurring";
  }
  return bucket === "upcoming" ? "Upcoming" : "Past";
}

function DateRail({ room, today }: { room: Room; today: string }) {
  const upcoming = cadenceBucket(room, today) === "upcoming";

  if (!room.startDate) {
    return (
      <div className="w-[52px] shrink-0 text-center">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground-tertiary">
          {room.isRecurring ? "Every" : "When"}
        </span>
        <span className="mt-1 block text-[19px] font-semibold leading-none text-foreground">
          {room.isRecurring ? "↻" : "TBD"}
        </span>
        {room.isRecurring ? (
          <span className="mt-1 block text-[10px] text-foreground-tertiary">
            ongoing
          </span>
        ) : null}
      </div>
    );
  }

  const [yearStr, month, day] = room.startDate.split("-");
  const m = Number(month);
  const d = Number(day);
  const weekday = weekdayAbbrev[new Date(Number(yearStr), m - 1, d).getDay()];

  return (
    <div
      className={`w-[52px] shrink-0 rounded-card px-1 py-1.5 text-center ${
        upcoming ? "bg-foreground text-background" : ""
      }`}
    >
      <span
        className={`block text-[10px] font-semibold uppercase tracking-[0.1em] ${
          upcoming ? "text-background/70" : "text-foreground-tertiary"
        }`}
      >
        {monthAbbrev[m - 1]}
      </span>
      <span className="mt-0.5 block text-[21px] font-semibold leading-none tabular-nums">
        {String(d).padStart(2, "0")}
      </span>
      <span
        className={`mt-0.5 block text-[10px] ${
          upcoming ? "text-background/70" : "text-foreground-tertiary"
        }`}
      >
        {weekday}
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

function EventRow({
  room,
  today,
  reduce,
}: {
  room: Room;
  today: string;
  reduce: boolean;
}) {
  const [open, setOpen] = useState(false);
  const group = ECOSYSTEM_GROUP_BY_ID[room.ecosystemGroup];

  return (
    <m.article variants={itemVariants} className="border-t border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-card py-4 text-left transition-opacity outline-hidden active:opacity-70 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:gap-4"
      >
        <DateRail room={room} today={today} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-semibold leading-tight tracking-tight text-foreground">
            {room.name}
          </h2>
          <p className="mt-1 truncate text-[12.5px] leading-snug text-foreground-tertiary">
            {room.dateOrCadence}
            {room.host ? <span className="px-1.5">·</span> : null}
            {room.host}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="hidden text-[11.5px] font-medium text-foreground-tertiary sm:inline">
            {stateLabel(room, today)}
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
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                <Fact label="Host" value={room.host} />
                <Fact label="Venue" value={room.venue} />
                <Fact label="Audience" value={room.audience} />
                <Fact label="Kind" value={room.type} />
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground-tertiary">
                  <span
                    aria-hidden
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: group.hue }}
                  />
                  {group.label}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/join?ref=${encodeURIComponent(room.id)}`}
                    className="inline-flex h-7 items-center gap-1 rounded-button border border-border px-2.5 text-xs font-medium text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
                  >
                    Built here? Add it to your record
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <ClaimButton
                    target={{
                      kind: "room",
                      eventId: room.id,
                      eventName: room.name,
                    }}
                    label="I know this one"
                    size="xs"
                    variant="ghost"
                  />
                  {room.sourceUrl ? (
                    <a
                      href={room.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-7 items-center gap-1 rounded-button border border-border px-2.5 text-xs font-medium text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
                    >
                      Source <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </m.article>
  );
}

export function EventsScreen() {
  const reduce = useReducedMotion() ?? false;
  const [timeTab, setTimeTab] = useState<TimeTab>("upcoming");
  const [category, setCategory] = useState<EcosystemGroupId | "all">("all");
  const [query, setQuery] = useState("");
  const today = useMemo(() => todayIso(), []);

  const sourceDomains = useMemo(() => {
    const domains = new Set(
      ROOMS.map((room) => {
        try {
          return new URL(room.sourceUrl).hostname.replace(/^www\./, "");
        } catch {
          return null;
        }
      }).filter(Boolean),
    );
    return domains.size;
  }, []);

  const filtered = useMemo(
    () =>
      ROOMS.filter((room) => matchesTimeTab(room, timeTab, today))
        .filter((room) => matchesCategory(room, category))
        .filter((room) => matchesQuery(room, query))
        .sort(sortForTab(timeTab)),
    [category, query, timeTab, today],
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
            Did we get them all?
          </h1>
          <p className="mt-4 max-w-[560px] text-[14px] leading-relaxed text-foreground-secondary">
            Every hackathon, demo day, pitch night, and recurring builder room
            we could find across Western New York. Hosting one we missed? Did
            your work come out of one? Tell us — we&rsquo;re getting the map
            right before events link up to projects.{" "}
            <span className="text-foreground-tertiary">
              {ROOMS.length} mapped · {sourceDomains} sources.
            </span>
          </p>
          <div className="mt-5">
            <ClaimButton
              target={{ kind: "suggest" }}
              label="Add one we missed"
              size="sm"
            />
          </div>
        </header>

        <section>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-1.5">
              {timeTabs.map((tab) => {
                const active = tab.id === timeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTimeTab(tab.id)}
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
                placeholder="Search event, host, venue..."
                className="h-9 w-full rounded-input border border-border bg-background pl-9 pr-3 text-[13px] text-foreground outline-hidden transition-colors placeholder:text-foreground-tertiary focus:border-border-hover focus:ring-2 focus:ring-foreground/15"
              />
            </label>
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {categoryFilters.map((filter) => {
              const active = filter.id === category;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setCategory(filter.id)}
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
            key={`${timeTab}-${category}`}
            variants={listVariants}
            initial={reduce ? false : "hidden"}
            animate="show"
            className="mt-2"
          >
            {filtered.length > 0 ? (
              <>
                {filtered.map((room) => (
                  <EventRow
                    key={room.id}
                    room={room}
                    today={today}
                    reduce={reduce}
                  />
                ))}
                <div className="border-t border-border" />
              </>
            ) : (
              <div className="border-t border-border py-10 text-center text-[13px] text-foreground-secondary">
                Nothing here matches.{" "}
                <span className="text-foreground-tertiary">
                  If we missed one, add it — past, upcoming, or recurring.
                </span>
              </div>
            )}
          </m.div>
        </section>

        <section className="rounded-card border border-border bg-card px-5 py-7 text-center sm:px-8">
          <h2 className="text-[19px] font-semibold tracking-tight text-foreground">
            Did we get them all?
          </h2>
          <p className="mx-auto mt-2 max-w-[440px] text-[13px] leading-relaxed text-foreground-secondary">
            That&rsquo;s the whole map as we have it — {ROOMS.length} rooms from{" "}
            {sourceDomains} sources. If we missed one, add it. If it looks
            complete to you, that&rsquo;s just as useful to know.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <ClaimButton
              target={{ kind: "suggest" }}
              label="Add one we missed"
              size="sm"
            />
            <ClaimButton
              target={{ kind: "confirm" }}
              label="Looks complete to me"
              size="sm"
              variant="secondary"
            />
          </div>
        </section>

        <footer className="border-t border-border pt-6">
          <p className="max-w-[560px] text-[12px] leading-relaxed text-foreground-tertiary">
            A temporary Buffalo Projects map. We check every submission by hand
            — nothing shows as verified, claimed, or connected until we confirm
            it. We&rsquo;re finding the gaps now, before events link up to
            projects.
          </p>
        </footer>
      </section>
    </main>
  );
}
