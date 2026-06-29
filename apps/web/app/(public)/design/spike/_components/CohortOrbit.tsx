"use client";

/**
 * CohortOrbit — a NEW landing component (spike), not a re-dress of an existing
 * one. The cohort as a living system: a centre hub ("your room") with real
 * builders orbiting it on two rings. Built on Magic UI's OrbitingCircles
 * (external, real component), re-skinned to our dark/blue register.
 *
 * The point of the spike: this is what "external component + real content +
 * re-skinned" looks like, vs the hand-coded constellation it replaces.
 */

import { OrbitingCircles } from "./OrbitingCircles";

// Stand-in builders (initials + craft). Real avatars would slot in unchanged.
const INNER = [
  { initials: "JR", craft: "MCP" },
  { initials: "AS", craft: "hardware" },
  { initials: "MK", craft: "civic" },
];
const OUTER = [
  { initials: "DL", craft: "research" },
  { initials: "Tn", craft: "design" },
  { initials: "Av", craft: "frontend" },
  { initials: "Bo", craft: "data" },
];

function BuilderNode({ initials }: { initials: string }) {
  return (
    <div className="flex size-full items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-[12px] font-medium text-white/85 shadow-[0_0_20px_-6px_rgba(47,115,240,0.5)] backdrop-blur-sm">
      {initials}
    </div>
  );
}

export function CohortOrbit() {
  return (
    <div className="relative flex h-[440px] w-full items-center justify-center overflow-hidden">
      {/* centre hub — the room */}
      <div className="relative z-10 flex size-24 flex-col items-center justify-center rounded-full border border-[#2f73f0]/40 bg-[#2f73f0]/10 text-center shadow-[0_0_60px_-10px_rgba(47,115,240,0.6)] backdrop-blur-sm">
        <span className="font-display text-[15px] font-semibold leading-none text-white">
          4–6
        </span>
        <span className="mt-1 text-[10px] uppercase tracking-[0.16em] text-white/55">
          matched
        </span>
      </div>

      {/* outer ring — slower, reversed */}
      <OrbitingCircles
        iconSize={44}
        radius={170}
        duration={32}
        reverse
        pathClassName="stroke-white/[0.07]"
      >
        {OUTER.map((b) => (
          <BuilderNode key={b.initials} initials={b.initials} />
        ))}
      </OrbitingCircles>

      {/* inner ring — closer, faster */}
      <OrbitingCircles
        iconSize={40}
        radius={104}
        duration={22}
        pathClassName="stroke-white/[0.07]"
      >
        {INNER.map((b) => (
          <BuilderNode key={b.initials} initials={b.initials} />
        ))}
      </OrbitingCircles>
    </div>
  );
}
