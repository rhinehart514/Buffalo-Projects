"use client";

import { m, type Variants } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

import { ClaimButton } from "./ClaimCapture";
import { MONTH_LABEL, WEEKDAYS } from "./shared";

import {
  BRAND_BLUE,
  ECOSYSTEM_GROUP_BY_ID,
  type Room,
} from "@/data/buffalo-events";
import { EASE, SPRING } from "@/lib/animations";

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.03 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE.out } },
};

function DayEvent({ room }: { room: Room }) {
  const group = ECOSYSTEM_GROUP_BY_ID[room.ecosystemGroup];
  return (
    <m.div
      variants={itemVariants}
      className="flex items-start gap-2.5 border-t border-white/[0.06] py-3 first:border-t-0"
    >
      <span
        aria-hidden
        className="mt-1 h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: group.hue }}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium leading-tight text-foreground">
          {room.name}
        </p>
        <p className="mt-0.5 text-[11px] text-foreground-tertiary">
          {group.label}
        </p>
      </div>
      <ClaimButton
        target={{ kind: "room", eventId: room.id, eventName: room.name }}
        label="Claim"
        size="xs"
      />
    </m.div>
  );
}

/**
 * Bounded month grid + selected-day detail. Defaults to June 2026 (the launch
 * month) when present in the dated set, else the first month with events.
 */
export function MonthCalendar({
  dated,
  defaultYm = "2026-06",
}: {
  dated: Room[];
  defaultYm?: string;
}) {
  const months = useMemo(() => {
    const set = new Set<string>();
    for (const r of dated) {
      if (r.startDate) {
        set.add(r.startDate.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [dated]);

  const defaultIdx = Math.max(
    0,
    (() => {
      const exact = months.indexOf(defaultYm);
      if (exact !== -1) {
        return exact;
      }
      const i = months.findIndex((m) => m >= defaultYm);
      return i === -1 ? months.length - 1 : i;
    })(),
  );

  const [idx, setIdx] = useState(defaultIdx);
  const ym = months[idx] ?? defaultYm;
  const [yStr, mStr] = ym.split("-");
  const year = Number(yStr);
  const month = Number(mStr);

  const byDay = useMemo(() => {
    const map = new Map<number, Room[]>();
    for (const r of dated) {
      if (!r.startDate || r.startDate.slice(0, 7) !== ym) {
        continue;
      }
      const day = Number(r.startDate.slice(8, 10));
      const list = map.get(day) ?? [];
      list.push(r);
      map.set(day, list);
    }
    return map;
  }, [dated, ym]);

  const firstEventDay = useMemo(() => {
    const days = Array.from(byDay.keys()).sort((a, b) => a - b);
    return days[0] ?? null;
  }, [byDay]);

  const [selectedDay, setSelectedDay] = useState<number | null>(firstEventDay);
  const effectiveSelected =
    selectedDay && byDay.has(selectedDay) ? selectedDay : firstEventDay;

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }

  const goPrev = () => {
    setIdx((i) => Math.max(0, i - 1));
    setSelectedDay(null);
  };
  const goNext = () => {
    setIdx((i) => Math.min(months.length - 1, i + 1));
    setSelectedDay(null);
  };

  const selectedRooms = effectiveSelected
    ? (byDay.get(effectiveSelected) ?? [])
    : [];

  return (
    <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      {/* glass calendar panel */}
      <div className="rounded-card border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={goPrev}
            disabled={idx === 0}
            aria-label="Previous month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-white/10 text-foreground-secondary transition-colors hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[16px] font-semibold tracking-tight text-foreground">
            {MONTH_LABEL[month - 1]} {year}
          </span>
          <button
            type="button"
            onClick={goNext}
            disabled={idx >= months.length - 1}
            aria-label="Next month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-white/10 text-foreground-secondary transition-colors hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[10.5px] font-medium uppercase tracking-wide text-foreground-tertiary">
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-1">
              {w}
            </span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {cells.map((day, i) => {
            if (day === null) {
              return <span key={`e-${i}`} className="aspect-square" />;
            }
            const dayRooms = byDay.get(day) ?? [];
            const has = dayRooms.length > 0;
            const isSel = day === effectiveSelected;
            return (
              <m.button
                key={day}
                type="button"
                onClick={() => has && setSelectedDay(day)}
                disabled={!has}
                whileHover={has && !isSel ? { scale: 1.06 } : undefined}
                transition={SPRING.snappy}
                style={isSel ? { backgroundColor: BRAND_BLUE } : undefined}
                className={`relative flex aspect-square items-start justify-start rounded-control border p-1.5 text-[12px] tabular-nums transition-colors ${
                  isSel
                    ? "border-white/30 font-semibold text-white"
                    : has
                      ? "border-white/10 bg-white/[0.05] text-foreground hover:bg-white/10"
                      : "border-transparent text-foreground-tertiary/40"
                }`}
              >
                <span>{day}</span>
                {has ? (
                  <span
                    aria-hidden
                    className="absolute bottom-1.5 left-1.5 flex gap-1"
                  >
                    {dayRooms.slice(0, 3).map((r) => (
                      <span
                        key={r.id}
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSel ? "ring-[1.5px] ring-white/55" : ""
                        }`}
                        style={{
                          backgroundColor:
                            ECOSYSTEM_GROUP_BY_ID[r.ecosystemGroup].hue,
                        }}
                      />
                    ))}
                  </span>
                ) : null}
              </m.button>
            );
          })}
        </div>
        <p className="mt-3 text-[11.5px] text-foreground-tertiary">
          Dated events only. Ongoing rooms are in the band below.
        </p>
      </div>

      {/* selected-day detail */}
      <div className="min-w-0 rounded-card border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
        <h3 className="text-[13px] font-semibold text-foreground">
          {selectedRooms.length > 0
            ? `${selectedRooms.length} ${selectedRooms.length === 1 ? "event" : "events"}`
            : "Select a day"}
        </h3>
        <p className="mt-0.5 text-[11.5px] tabular-nums text-foreground-tertiary">
          {effectiveSelected
            ? `${MONTH_LABEL[month - 1]} ${effectiveSelected}, ${year}`
            : `${MONTH_LABEL[month - 1]} ${year}`}
        </p>
        {selectedRooms.length > 0 ? (
          <m.div
            variants={listVariants}
            initial="hidden"
            animate="show"
            className="mt-3"
          >
            {selectedRooms.map((room) => (
              <DayEvent key={room.id} room={room} />
            ))}
          </m.div>
        ) : (
          <p className="mt-3 text-[12.5px] text-foreground-secondary">
            Pick a highlighted day to see what ships there.
          </p>
        )}
      </div>
    </div>
  );
}
