"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";

import { CohortInterestForm } from "../../(public)/_components/CohortInterestForm";

import { cadenceBucket, todayIso } from "./_components/shared";

import { Button, Display, Input, Section, Select } from "@/components/ui-next";
import { ROOMS, type EcosystemGroupId, type Room } from "@/data/buffalo-events";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EVENTS_LAST_CHECKED = "August 5, 2026";
const HOSTED_EVENT_PLAN = {
  place: "469 Franklin Makerspace",
  format: "12 people",
  cost: "Free",
  cadence: "Twice monthly",
  time: "5–8 PM",
} as const;
type CategoryFilter = EcosystemGroupId | "all";

const categoryFilters: ReadonlyArray<{
  id: CategoryFilter;
  label: string;
}> = [
  { id: "all", label: "All kinds" },
  { id: "project-producing", label: "Build events" },
  { id: "student-founder-pipeline", label: "Student founder" },
  { id: "founder-build-room", label: "Founder rooms" },
  { id: "capital-investor-room", label: "Capital" },
  { id: "incubator-support-infrastructure", label: "Incubators & support" },
  { id: "talent-hiring-surface", label: "Hiring & careers" },
  { id: "technical-community-room", label: "Technical" },
  { id: "recognition-story-surface", label: "Awards & showcases" },
  { id: "main-street-business-builder", label: "Small business" },
];

function isCategoryFilter(value: string): value is CategoryFilter {
  return categoryFilters.some((filter) => filter.id === value);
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
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query.trim().toLowerCase());
}

function matchesCategory(room: Room, category: CategoryFilter): boolean {
  return category === "all" || room.ecosystemGroup === category;
}

const INTERNAL_CADENCE_PATTERN =
  /\b(active|tbd|feed|directory|network|ongoing|page live)\b/i;

function publicCadence(room: Room): string | null {
  if (INTERNAL_CADENCE_PATTERN.test(room.dateOrCadence)) {
    return null;
  }

  return room.dateOrCadence
    .replace(/quarterly-ish/gi, "roughly quarterly")
    .replace(/bi-weekly/gi, "every other week");
}

function publicTime(room: Room): string | null {
  return (
    room.dateOrCadence.match(
      /\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM)(?:\s+to\s+\d{1,2}(?::\d{2})?\s*(?:AM|PM))?)/i,
    )?.[1] ?? null
  );
}

function startTimeMinutes(room: Room): number {
  const match = room.dateOrCadence.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i,
  );
  if (!match) {
    return Number.POSITIVE_INFINITY;
  }

  const [, rawHour = "0", rawMinute = "0", meridiem = "AM"] = match;
  const hour =
    (Number(rawHour) % 12) + (meridiem.toUpperCase() === "PM" ? 12 : 0);
  return hour * 60 + Number(rawMinute);
}

function formatShortDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(`${isoDate}T12:00:00`));
}

function publicDateSpan(room: Room): string | null {
  const match = room.dateOrCadence.match(
    /\b(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})\b/,
  );
  if (!match) {
    return null;
  }

  const [, start = "", end = ""] = match;
  const startLabel = formatShortDate(start);
  const endLabel = formatShortDate(end);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${startLabel}–${Number(end.slice(8, 10))}`;
  }
  return `${startLabel}–${endLabel}`;
}

function publicDateLabel(room: Room): string {
  return (
    publicDateSpan(room) ??
    (room.startDate ? formatShortDate(room.startDate) : "Date listed by host")
  );
}

function monthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

function monthParts(key: string): [year: number, month: number] {
  const [year = 1970, month = 1] = key.split("-").map(Number);
  return [year, month];
}

function monthLabel(key: string): string {
  const [year, month] = monthParts(key);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

function daysForMonth(key: string) {
  const [year, month] = monthParts(key);
  const dayCount = new Date(year, month, 0).getDate();
  const leading = new Date(year, month - 1, 1).getDay();
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
}

function isoForDay(key: string, day: number): string {
  return `${key}-${String(day).padStart(2, "0")}`;
}

function EventLink({
  room,
  compact = false,
}: {
  room: Room;
  compact?: boolean;
}) {
  const time = publicTime(room);
  const dateSpan = publicDateSpan(room);
  const artwork = room.imagePath ? (
    <span
      data-event-artwork
      className={`block aspect-square overflow-hidden border border-border bg-white ${
        compact ? "size-10" : "size-[4.5rem]"
      }`}
    >
      <img
        src={room.imagePath}
        alt={room.imageAlt ?? ""}
        loading="lazy"
        decoding="async"
        className="size-full object-contain"
      />
    </span>
  ) : null;

  return (
    <a
      href={room.sourceUrl}
      target="_blank"
      rel="noreferrer"
      aria-label={`${publicDateLabel(room)}${time ? `, ${time}` : ""}, ${room.name}, hosted by ${room.host}. Opens in a new tab.`}
      className={`focus-blue group block text-left ${
        compact ? "py-1" : "py-1.5"
      }`}
    >
      <span
        className={
          artwork
            ? `grid min-w-0 items-start ${
                compact
                  ? "grid-cols-[2.5rem_minmax(0,1fr)] gap-2"
                  : "grid-cols-[minmax(0,1fr)_4.5rem] gap-4"
              }`
            : "block min-w-0"
        }
      >
        {compact ? artwork : null}
        <span className="block min-w-0">
          {compact && (dateSpan || time) ? (
            <span className="mb-1 block text-[10px] tabular-nums text-foreground-tertiary">
              {dateSpan ? `${dateSpan}${time ? " · " : ""}` : ""}
              {time}
            </span>
          ) : null}
          <span className="block text-xs font-medium leading-tight text-foreground transition-colors group-hover:text-foreground-secondary">
            {room.name}
          </span>
          <span
            className={`mt-1 block leading-snug text-foreground-tertiary ${
              compact ? "text-[10px]" : "text-[11px]"
            }`}
          >
            {!compact && time ? `${time} · ` : ""}
            {room.host}
          </span>
        </span>
        {!compact ? artwork : null}
      </span>
    </a>
  );
}

export function EventsScreen() {
  const today = useMemo(() => todayIso(), []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");

  const upcoming = useMemo(
    () =>
      ROOMS.filter(
        (room): room is Room & { startDate: string } =>
          Boolean(room.startDate) && cadenceBucket(room, today) === "upcoming",
      ).sort(
        (a, b) =>
          a.startDate.localeCompare(b.startDate) ||
          startTimeMinutes(a) - startTimeMinutes(b) ||
          a.name.localeCompare(b.name),
      ),
    [today],
  );

  const monthKeys = useMemo(() => {
    const keys = [...new Set(upcoming.map((room) => monthKey(room.startDate)))];
    return keys.length > 0 ? keys : [monthKey(today)];
  }, [today, upcoming]);

  const [selectedMonth, setSelectedMonth] = useState(
    monthKeys[0] ?? monthKey(today),
  );
  const selectedMonthIndex = Math.max(0, monthKeys.indexOf(selectedMonth));

  const visibleDated = useMemo(
    () =>
      upcoming
        .filter((room) => monthKey(room.startDate) === selectedMonth)
        .filter((room) => matchesCategory(room, category))
        .filter((room) => matchesQuery(room, query)),
    [category, query, selectedMonth, upcoming],
  );

  const recurring = useMemo(
    () =>
      ROOMS.filter((room) => cadenceBucket(room, today) === "recurring")
        .filter((room) => matchesCategory(room, category))
        .filter((room) => matchesQuery(room, query))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [category, query, today],
  );

  const days = useMemo(() => daysForMonth(selectedMonth), [selectedMonth]);

  function moveMonth(direction: -1 | 1) {
    const next = monthKeys[selectedMonthIndex + direction];
    if (next) {
      setSelectedMonth(next);
    }
  }

  return (
    <main className="min-h-screen bg-black text-foreground">
      <Section
        maxWidth="2xl"
        padding="lg"
        className="pb-10 pt-20 md:pb-14 md:pt-24"
      >
        <p className="eyebrow">Buffalo Projects</p>
        <Display as="h1" size="xl" className="mt-6 max-w-[800px]">
          Build at Franklin. See what’s happening around Buffalo.
        </Display>
        <p className="mt-6 max-w-[620px] text-[16px] leading-relaxed text-foreground-secondary">
          Buffalo Projects plans free, twice-monthly project work nights at{" "}
          {HOSTED_EVENT_PLAN.place}. This calendar also lists independent events
          across Western New York, labeled by their actual host.
        </p>
      </Section>

      <Section maxWidth="2xl" padding="md" className="pt-0">
        <div className="border-y border-border py-9">
          <h2 className="text-xl font-semibold text-foreground">
            At 469 Franklin
          </h2>
          <div className="mt-7 grid gap-8 md:grid-cols-2 md:gap-0">
            <div className="md:pr-10">
              <h3 className="text-sm font-semibold text-foreground">
                Buffalo Projects work nights
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-foreground-tertiary">
                Planning now · {HOSTED_EVENT_PLAN.cost} ·{" "}
                {HOSTED_EVENT_PLAN.format} · {HOSTED_EVENT_PLAN.cadence} ·{" "}
                {HOSTED_EVENT_PLAN.time}
              </p>
              <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-foreground-secondary">
                Bring a project, an unfinished idea, or something blocking you.
                Most of the session is hands-on work: build, compare notes, and
                help one another move one real project forward.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-5">
                <a href="#interest">Register interest</a>
              </Button>
            </div>

            <div className="border-t border-border pt-8 md:border-l md:border-t-0 md:pl-10 md:pt-0">
              <h3 className="text-sm font-semibold text-foreground">
                Other people can host here, too
              </h3>
              <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-foreground-secondary">
                If you have a practical workshop, project night, or small
                gathering that benefits from the room, tell us what you want to
                run. Confirmed events will name their actual host instead of
                being presented as Buffalo Projects programming.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-5">
                <a href="mailto:rhinehart514@gmail.com?subject=Hosting%20an%20event%20at%20469%20Franklin">
                  Ask about hosting an event
                </a>
              </Button>
            </div>
          </div>
        </div>
      </Section>

      <Section maxWidth="2xl" padding="md" className="pt-4 md:pt-6">
        <div className="flex items-end justify-between gap-6 border-t border-border pt-8">
          <div>
            <p className="eyebrow">Around Buffalo</p>
            <h2
              className="mt-3 text-2xl font-semibold text-foreground"
              aria-live="polite"
              aria-atomic="true"
            >
              {monthLabel(selectedMonth)}
            </h2>
            <p className="mt-2 text-xs text-foreground-tertiary">
              {visibleDated.length} events · Dates checked {EVENTS_LAST_CHECKED}
              .
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <a href="webcal://buffaloprojects.com/events/calendar.ics">
                  Subscribe to calendar
                </a>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <a href="/events/calendar.ics" download="buffalo-projects.ics">
                  Download .ics
                </a>
              </Button>
              <span className="text-xs text-foreground-tertiary">
                Subscription stays updated. Download imports the current dates.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Previous event month"
              disabled={selectedMonthIndex === 0}
              onClick={() => moveMonth(-1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Next event month"
              disabled={selectedMonthIndex === monthKeys.length - 1}
              onClick={() => moveMonth(1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>

        <div className="mt-7 grid gap-3 border-b border-border pb-7 md:grid-cols-[1fr_15rem]">
          <Input
            label={`Search ${monthLabel(selectedMonth)}`}
            aria-label="Search events"
            value={query}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              setQuery(event.target.value)
            }
            placeholder="Search event, host, or venue"
            leftIcon={<Search className="size-4" aria-hidden />}
            className="h-11"
          />
          <Select
            label="Event kind"
            aria-label="Event kind"
            value={category}
            onChange={(event: { target: { value: string } }) => {
              if (isCategoryFilter(event.target.value)) {
                setCategory(event.target.value);
              }
            }}
            className="h-11"
          >
            {categoryFilters.map((filter) => (
              <option key={filter.id} value={filter.id}>
                {filter.label}
              </option>
            ))}
          </Select>
        </div>

        {visibleDated.length > 0 ? (
          <div className="mt-5 hidden md:block">
            <div className="grid grid-cols-7 border-l border-t border-border">
              {WEEKDAYS.map((weekday) => (
                <div
                  key={weekday}
                  className="border-b border-r border-border px-3 py-2 text-xs font-medium text-foreground-tertiary"
                >
                  {weekday}
                </div>
              ))}
              {days.map((day, index) => {
                if (day === null) {
                  return (
                    <div
                      key={`empty-${index}`}
                      aria-hidden
                      className="min-h-32 border-b border-r border-border bg-foreground/[0.015]"
                    />
                  );
                }
                const iso = isoForDay(selectedMonth, day);
                const dayRooms = visibleDated.filter(
                  (room) => room.startDate === iso,
                );
                return (
                  <div
                    key={iso}
                    className="min-h-32 border-b border-r border-border p-3"
                  >
                    <time
                      dateTime={iso}
                      className="text-xs tabular-nums text-foreground-tertiary"
                    >
                      {day}
                    </time>
                    <div className="mt-2 space-y-2">
                      {dayRooms.map((room) => (
                        <EventLink key={room.id} room={room} compact />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="mt-5 hidden border-y border-border py-8 text-sm text-foreground-secondary md:block">
            No {monthLabel(selectedMonth)} events match these filters.
          </p>
        )}

        <div className="mt-3 divide-y divide-border md:hidden">
          {visibleDated.length > 0 ? (
            visibleDated.map((room) => (
              <div
                key={room.id}
                className="grid grid-cols-[4rem_1fr] gap-4 py-4"
              >
                <time
                  dateTime={room.startDate}
                  className="text-xs font-medium uppercase text-foreground-tertiary"
                >
                  {publicDateLabel(room)}
                </time>
                <EventLink room={room} />
              </div>
            ))
          ) : (
            <p className="py-8 text-sm text-foreground-secondary">
              No {monthLabel(selectedMonth)} events match these filters.
            </p>
          )}
        </div>
        <div className="mt-14 grid gap-8 border-t border-border pt-10 lg:grid-cols-[0.38fr_0.62fr]">
          <div>
            <p className="eyebrow">Meet regularly</p>
            <h2 className="mt-4 text-xl font-semibold text-foreground">
              Rooms you can return to
            </h2>
          </div>
          <div className="grid gap-x-8 sm:grid-cols-2">
            {recurring.length > 0 ? (
              recurring.map((room) => {
                const cadence = publicCadence(room);
                return (
                  <a
                    key={room.id}
                    href={room.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-blue group flex items-start justify-between gap-4 border-t border-border py-4"
                  >
                    <span>
                      <span className="block text-sm font-medium text-foreground">
                        {room.name}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-foreground-tertiary">
                        {cadence ? `${cadence} · ` : ""}
                        {room.host}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="mt-0.5 size-4 shrink-0 text-foreground-tertiary transition-colors group-hover:text-foreground"
                      aria-hidden
                    />
                  </a>
                );
              })
            ) : (
              <p className="border-t border-border py-6 text-sm text-foreground-secondary sm:col-span-2">
                No recurring rooms match these filters.
              </p>
            )}
          </div>
        </div>
      </Section>

      <Section
        id="interest"
        maxWidth="2xl"
        padding="lg"
        className="pt-8 md:pt-12"
      >
        <div className="grid gap-10 border-t border-border pt-12 lg:grid-cols-[0.72fr_1.28fr] lg:gap-14">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Buffalo Projects Open Cohorts
            </p>
            <Display as="h2" size="md" className="mt-5 max-w-[15ch]">
              Register interest.
            </Display>
            <p className="mt-5 max-w-[38ch] text-sm leading-relaxed text-foreground-secondary">
              The planned room is free and in person, for 12 people moving real
              projects forward. Register interest and we’ll email you when the
              schedule is ready.
            </p>
          </div>
          <div className="border-t border-border pt-7 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <CohortInterestForm source="calendar" />
          </div>
        </div>
      </Section>
    </main>
  );
}
