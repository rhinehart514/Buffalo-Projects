"use client";

import { AnimatePresence, m, type Variants } from "framer-motion";
import { ChevronDown, MapPin } from "lucide-react";
import { useState } from "react";

import { ClaimButton } from "./ClaimCapture";
import { EventLogo } from "./EventLogo";
import { type Family, monogram, todayIso } from "./shared";

import {
  BRAND_BLUE,
  ECOSYSTEM_GROUP_BY_ID,
  type Room,
} from "@/data/buffalo-events";
import { EASE, SPRING } from "@/lib/animations";

const fanVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035 } },
};
const fanItem: Variants = {
  hidden: { opacity: 0, y: -6 },
  show: { opacity: 1, y: 0, transition: SPRING.snappy },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE.out } },
};

/**
 * A family reads as one of three KINDS, derived entirely from real fields.
 * The card's anatomy differs by kind, so the grid stops being identical:
 * a recurring room, a one-time event, and a multi-edition series are
 * visibly different shapes. Cadence is shown verbatim (room.dateOrCadence),
 * never a fabricated date.
 */
type Kind = "series" | "recurring" | "dated";

function familyKind(family: Family): Kind {
  if (family.instances.length > 1) {
    return "series";
  }
  return family.instances[0]!.isRecurring ? "recurring" : "dated";
}

/** Year range across a series' dated instances, e.g. "2019–2025" or "2024". */
function yearSpan(instances: Room[]): string | null {
  const years = instances
    .map((r) => r.startDate?.slice(0, 4))
    .filter((y): y is string => Boolean(y));
  if (years.length === 0) {
    return null;
  }
  const min = years.reduce((a, b) => (a < b ? a : b));
  const max = years.reduce((a, b) => (a > b ? a : b));
  return min === max ? min : `${min}–${max}`;
}

function InstanceRow({ room, hue }: { room: Room; hue: string }) {
  return (
    <div className="flex items-center gap-2.5 border-t border-white/[0.06] py-2 text-[12px]">
      <span
        aria-hidden
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: hue }}
      />
      <span className="min-w-0 flex-1 truncate text-foreground">
        {room.name}
      </span>
      <span
        className="shrink-0 text-[11px] tabular-nums text-foreground-tertiary"
        title={room.dateOrCadence}
      >
        {room.dateOrCadence}
      </span>
    </div>
  );
}

export function FamilyCard({ family }: { family: Family }) {
  const meta = ECOSYSTEM_GROUP_BY_ID[family.dominant];
  const mono = monogram(family.family);
  const kind = familyKind(family);
  const lead = family.instances[0]!;
  const [open, setOpen] = useState(false);
  const today = todayIso();

  // Brand blue is a status accent only — reserved for genuinely upcoming
  // dated events, so it stays rare and meaningful (not on ~half the cards).
  const upcoming =
    kind === "series"
      ? family.instances.some((r) => r.startDate && r.startDate >= today)
      : Boolean(lead.startDate && lead.startDate >= today);

  const span = yearSpan(family.instances);
  const heroLine =
    kind === "series"
      ? `${family.instances.length} editions${span ? ` · ${span}` : ""}`
      : lead.dateOrCadence;

  const host = lead.host?.trim();
  const venue = lead.venue?.trim();
  const isFlagship = lead.priority === "P0";

  return (
    <m.div
      variants={cardVariants}
      whileHover={{ y: -3, boxShadow: "0 12px 32px -18px rgba(0,0,0,0.65)" }}
      transition={SPRING.snappy}
      // Surface "panel" material (border-border bg-card) — glass removed per DESIGN.md.
      // P0 (flagship) rooms carry a slightly stronger hairline.
      className={`flex flex-col rounded-card border bg-card p-4 ${
        isFlagship ? "border-border-hover" : "border-border"
      }`}
    >
      {/* Type eyebrow + status — the per-kind differentiator. */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <span
          className="min-w-0 truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground-tertiary"
          title={lead.type}
        >
          {lead.type}
        </span>
        {upcoming ? (
          <span
            className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium"
            style={{ color: BRAND_BLUE }}
          >
            <span
              aria-hidden
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: BRAND_BLUE }}
            />
            Upcoming
          </span>
        ) : kind === "recurring" ? (
          <span className="shrink-0 text-[10.5px] font-medium text-foreground-tertiary">
            Ongoing
          </span>
        ) : null}
      </div>

      {/* Identity. */}
      <div className="flex items-start gap-3">
        <EventLogo
          sourceUrl={family.sourceUrl}
          monogram={mono}
          hue={meta.hue}
          size={42}
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[14px] font-semibold leading-tight text-foreground">
            {family.family}
          </h3>
          <p
            className="mt-0.5 truncate text-[12px] tabular-nums text-foreground-secondary"
            title={heroLine}
          >
            {heroLine}
          </p>
        </div>
      </div>

      {/* Real context — the inspectable signal the old card hid. */}
      {host || venue ? (
        <div className="mt-2.5 flex flex-col gap-1 text-[11px] text-foreground-tertiary">
          {host ? (
            <span className="truncate" title={host}>
              {host}
            </span>
          ) : null}
          {venue ? (
            <span className="flex min-w-0 items-center gap-1" title={venue}>
              <MapPin aria-hidden className="h-3 w-3 shrink-0" />
              <span className="truncate">{venue}</span>
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Series: expandable instance list. */}
      {kind === "series" ? (
        <div
          className="grid"
          style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
        >
          <AnimatePresence initial={false}>
            {open ? (
              <m.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: EASE.out }}
                className="overflow-hidden"
              >
                <m.div
                  variants={fanVariants}
                  initial="hidden"
                  animate="show"
                  className="mt-3"
                >
                  {family.instances.map((room) => (
                    <m.div key={room.id} variants={fanItem}>
                      <InstanceRow room={room} hue={meta.hue} />
                    </m.div>
                  ))}
                </m.div>
              </m.div>
            ) : null}
          </AnimatePresence>
        </div>
      ) : null}

      {/* Footer. */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        {kind === "series" ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 rounded-button border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11.5px] font-medium text-foreground-secondary transition-colors hover:border-white/20 hover:text-foreground"
          >
            {family.instances.length} instances
            <m.span
              animate={{ rotate: open ? 180 : 0 }}
              transition={SPRING.snappy}
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </m.span>
          </button>
        ) : (
          <span aria-hidden />
        )}
        <ClaimButton
          target={{
            kind: "room",
            eventId: lead.id,
            eventName: family.family,
          }}
          label="Claim"
          size="sm"
        />
      </div>
    </m.div>
  );
}
