"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { CohortInterestForm } from "../../(public)/_components/CohortInterestForm";

import { cadenceBucket, todayIso } from "./_components/shared";

import { Button, Display, Input, Section, Select } from "@/components/ui-next";
import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";
import { ROOMS, type EcosystemGroupId, type Room } from "@/data/buffalo-events";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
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
  { id: "technical-community-room", label: "Technical" },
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
  return (
    <a
      href={room.sourceUrl}
      target="_blank"
      rel="noreferrer"
      className={`focus-blue group block text-left ${
        compact ? "py-1" : "py-1.5"
      }`}
    >
      <span className="block text-xs font-medium leading-tight text-foreground transition-colors group-hover:text-foreground-secondary">
        {room.name}
      </span>
      {!compact ? (
        <span className="mt-1 block text-[11px] leading-snug text-foreground-tertiary">
          {room.host}
        </span>
      ) : null}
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
      ).sort((a, b) => a.startDate.localeCompare(b.startDate)),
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
          See what’s happening in Buffalo. Register interest for the first room.
        </Display>
        <p className="mt-6 max-w-[620px] text-[16px] leading-relaxed text-foreground-secondary">
          See upcoming meetups, talks, and build events around Western New York.
          Then register interest in the planned first room at{" "}
          {IN_PERSON_COHORT.place}. Dates are not announced yet.
        </p>
      </Section>

      <Section maxWidth="2xl" padding="md" className="pt-4 md:pt-6">
        <div className="flex items-end justify-between gap-6 border-t border-border pt-8">
          <div>
            <p className="eyebrow">Around Buffalo</p>
            <h2 className="mt-3 text-2xl font-semibold text-foreground">
              {monthLabel(selectedMonth)}
            </h2>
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
            aria-label="Search events"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search event, host, or venue"
            leftIcon={<Search className="size-4" aria-hidden />}
            className="h-11"
          />
          <Select
            aria-label="Event kind"
            value={category}
            onChange={(event) => {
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
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                  }).format(new Date(`${room.startDate}T12:00:00`))}
                </time>
                <EventLink room={room} />
              </div>
            ))
          ) : (
            <p className="py-8 text-sm text-foreground-secondary">
              No dated events match these filters.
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
              recurring.slice(0, 12).map((room) => {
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
            <p className="eyebrow">First room</p>
            <Display as="h2" size="md" className="mt-5 max-w-[15ch]">
              Register interest for the first room.
            </Display>
            <p className="mt-5 max-w-[38ch] text-sm leading-relaxed text-foreground-secondary">
              The first room is planned at {IN_PERSON_COHORT.place}, twice
              monthly from 5–8 PM, for people learning and building with AI.
              Tell us what you want to learn or build and which evenings may
              work. This does not reserve a seat.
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
