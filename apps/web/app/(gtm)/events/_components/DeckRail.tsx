"use client";

import { m } from "framer-motion";

import { BRAND_BLUE, SURFACE_INK } from "@/data/buffalo-events";
import { SPRING } from "@/lib/animations";

export type SpaceId = string;

export interface RailDestination {
  id: SpaceId;
  label: string;
  hue: string;
  count?: number;
}

function RailItem({
  dest,
  active,
  onSelect,
}: {
  dest: RailDestination;
  active: boolean;
  onSelect: (id: SpaceId) => void;
}) {
  return (
    <m.button
      type="button"
      onClick={() => onSelect(dest.id)}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={SPRING.snappy}
      aria-current={active ? "true" : undefined}
      style={active ? { backgroundColor: dest.hue } : undefined}
      className={`flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[12px] font-medium transition-colors ${
        active
          ? "font-semibold text-white"
          : "text-foreground-secondary hover:bg-white/[0.05] hover:text-foreground"
      }`}
    >
      <span
        aria-hidden
        className={`h-[7px] w-[7px] shrink-0 rounded-full ${
          active ? "bg-white ring-[3px] ring-white/20" : ""
        }`}
        style={active ? undefined : { backgroundColor: dest.hue }}
      />
      <span className="min-w-0 flex-1 truncate">{dest.label}</span>
      {typeof dest.count === "number" ? (
        <span
          className={`shrink-0 rounded-[6px] px-1.5 py-0.5 text-[10.5px] tabular-nums ${
            active ? "bg-white/20 text-white/85" : "bg-white/[0.06]"
          }`}
        >
          {dest.count}
        </span>
      ) : null}
    </m.button>
  );
}

export function DeckRail({
  groupDests,
  active,
  onSelect,
}: {
  groupDests: RailDestination[];
  active: SpaceId;
  onSelect: (id: SpaceId) => void;
}) {
  const utilityDests: RailDestination[] = [
    { id: "calendar", label: "Calendar", hue: BRAND_BLUE },
    { id: "suggest", label: "Suggest an event", hue: BRAND_BLUE },
  ];

  return (
    <nav
      aria-label="Builder spaces"
      style={{ backgroundColor: `${SURFACE_INK}d9` }}
      className="z-20 flex shrink-0 flex-col border-white/[0.08] backdrop-blur-2xl md:h-full md:w-[232px] md:border-r"
    >
      {/* Logo + seasonal label — desktop only; mobile gets it in the canvas */}
      <div className="hidden flex-col justify-center gap-1.5 border-b border-white/[0.08] px-[18px] py-3 md:flex">
        <div className="flex items-center gap-1.5 text-[15px] font-semibold tracking-tight text-foreground">
          Buffalo Projects
          <span
            aria-hidden
            className="inline-block h-[5px] w-[5px] rounded-full"
            style={{
              backgroundColor: BRAND_BLUE,
              boxShadow: `0 0 8px ${BRAND_BLUE}b3`,
            }}
          />
        </div>
        <span
          className="inline-flex w-fit items-center rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
          style={{
            borderColor: `${BRAND_BLUE}59`,
            color: BRAND_BLUE,
            backgroundColor: `${BRAND_BLUE}1a`,
          }}
        >
          Seasonal map · Spring 2026
        </span>
      </div>

      {/* Destinations */}
      <div className="flex gap-1.5 overflow-x-auto p-2.5 md:flex-1 md:flex-col md:gap-0.5 md:overflow-y-auto md:overflow-x-hidden">
        {groupDests.map((dest) => (
          <div key={dest.id} className="shrink-0 md:shrink md:w-full">
            <RailItem
              dest={dest}
              active={active === dest.id}
              onSelect={onSelect}
            />
          </div>
        ))}
        <div className="my-2 hidden h-px bg-white/[0.08] md:block" />
        {utilityDests.map((dest) => (
          <div key={dest.id} className="shrink-0 md:shrink md:w-full">
            <RailItem
              dest={dest}
              active={active === dest.id}
              onSelect={onSelect}
            />
          </div>
        ))}
      </div>
    </nav>
  );
}
