"use client";

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  isSameMonth,
  startOfMonth,
  subMonths,
  isAfter,
  startOfDay,
} from "date-fns";
import { useState } from "react";

const TIME_SLOTS = ["Morning", "Afternoon", "Evening"] as const;
type TimeSlot = (typeof TIME_SLOTS)[number];

export interface AvailabilityEntry {
  date: string; // YYYY-MM-DD
  slots: TimeSlot[];
}

interface Props {
  value: AvailabilityEntry[];
  onChange: (entries: AvailabilityEntry[]) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function AvailabilityCalendar({ value, onChange }: Props) {
  const today = startOfDay(new Date());
  const [currentMonth, setCurrentMonth] = useState(startOfMonth(today));

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPadding = getDay(monthStart); // 0=Sun

  const selectedDates = value.map((e) => e.date);

  const isSelected = (day: Date) =>
    selectedDates.includes(format(day, "yyyy-MM-dd"));

  const toggleDate = (day: Date) => {
    const key = format(day, "yyyy-MM-dd");
    if (selectedDates.includes(key)) {
      onChange(value.filter((e) => e.date !== key));
    } else {
      onChange([...value, { date: key, slots: ["Evening"] }]);
    }
  };

  const toggleSlot = (dateKey: string, slot: TimeSlot) => {
    onChange(
      value.map((e) => {
        if (e.date !== dateKey) {
          return e;
        }
        const hasSlot = e.slots.includes(slot);
        const newSlots = hasSlot
          ? e.slots.filter((s) => s !== slot)
          : [...e.slots, slot];
        return { ...e, slots: newSlots.length > 0 ? newSlots : [slot] };
      }),
    );
  };

  const isPast = (day: Date) => !isAfter(day, today) && !isSameDay(day, today);

  // Sort selected dates for the sidebar
  const sortedSelected = [...value].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  return (
    <div className="space-y-6">
      {/* Calendar header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-sm text-white/60 transition-colors hover:border-white/[0.2] hover:text-white"
        >
          ←
        </button>
        <span className="text-sm font-medium text-white">
          {format(currentMonth, "MMMM yyyy")}
        </span>
        <button
          type="button"
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-sm text-white/60 transition-colors hover:border-white/[0.2] hover:text-white"
        >
          →
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="py-2 text-center text-xs text-white/30 uppercase"
          >
            {d}
          </div>
        ))}

        {/* Empty cells for padding */}
        {Array.from({ length: startPadding }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}

        {/* Days */}
        {days.map((day) => {
          const past = isPast(day);
          const selected = isSelected(day);
          const isToday = isSameDay(day, today);
          const inMonth = isSameMonth(day, currentMonth);

          return (
            <button
              key={day.toISOString()}
              type="button"
              disabled={past}
              onClick={() => toggleDate(day)}
              className={`
                relative aspect-square rounded-lg text-sm transition-all
                ${past ? "cursor-not-allowed text-white/10" : "cursor-pointer"}
                ${!past && !selected ? "text-white/60 hover:bg-white/[0.05] hover:text-white" : ""}
                ${selected ? "bg-[#3B82F6] text-white font-medium" : ""}
                ${isToday && !selected ? "ring-1 ring-white/20" : ""}
                ${!inMonth ? "opacity-0" : ""}
              `}
            >
              {format(day, "d")}
              {selected && (
                <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-white/80" />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected dates with time slots */}
      {sortedSelected.length > 0 && (
        <div className="space-y-3 border-t border-white/[0.06] pt-6">
          <p className="text-xs uppercase tracking-wider text-white/40">
            Your availability ({sortedSelected.length} date
            {sortedSelected.length !== 1 ? "s" : ""})
          </p>
          <div className="space-y-2">
            {sortedSelected.map((entry) => (
              <div
                key={entry.date}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3"
              >
                <span className="mr-auto min-w-[120px] text-sm text-white/80">
                  {format(new Date(entry.date + "T12:00:00"), "EEE, MMM d")}
                </span>
                <div className="flex gap-2">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => toggleSlot(entry.date, slot)}
                      className={`rounded-full border px-3 py-1 text-xs transition-all ${
                        entry.slots.includes(slot)
                          ? "border-[#3B82F6] bg-[#3B82F6]/20 text-[#3B82F6]"
                          : "border-white/[0.1] text-white/30 hover:border-white/[0.2] hover:text-white/50"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChange(value.filter((e) => e.date !== entry.date))
                  }
                  className="ml-1 text-white/20 transition-colors hover:text-red-400"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {sortedSelected.length === 0 && (
        <p className="text-sm text-white/20">
          Click dates when you&rsquo;re available to lead a session.
        </p>
      )}
    </div>
  );
}
