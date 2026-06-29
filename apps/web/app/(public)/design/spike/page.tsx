import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CohortOrbit } from "./_components/CohortOrbit";
import { SelfFilling } from "./_components/SelfFilling";

export const metadata: Metadata = {
  title: "Component spike",
  robots: { index: false, follow: false },
};

/**
 * /design/spike — a throwaway showcase (noindex) for judging NEW landing
 * components sourced from external motion-rich libraries (Magic UI), pulled
 * from the real shadcn registry and re-skinned to our dark/blue/Clash register.
 * Not wired into the landing; this is the "feel it before we commit" surface.
 */
export default function ComponentSpikePage() {
  return (
    <div className="dark min-h-screen bg-[#080b16] text-white">
      <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/45">
          Spike · external components, re-skinned
        </p>
        <h1 className="font-display mt-4 text-balance text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[0.98] tracking-[-0.02em]">
          New components, real motion — sourced, not hand-drawn.
        </h1>
        <p className="mt-5 max-w-[62ch] text-[15px] leading-relaxed text-white/60">
          Both blocks below are real Magic UI components pulled from the shadcn
          registry, then re-skinned to our register (dark film, the one blue,
          Clash Display) and filled with our real content. No illustration, no
          hand-coded artwork.
        </p>

        <div className="mt-16 space-y-20">
          <Option
            n="01"
            title="The cohort"
            source="Magic UI · Orbiting Circles"
            note="Builders orbiting a matched room. Real avatars slot straight in; the rings react to hover/state if we want them to."
          >
            <CohortOrbit />
          </Option>

          <Option
            n="02"
            title="It writes itself"
            source="Magic UI · Animated Beam"
            note="The record self-filling from real sources — terminal, GitHub, AI·MCP — light travelling into the record. The honest claim, shown."
          >
            <SelfFilling />
          </Option>
        </div>
      </div>
    </div>
  );
}

function Option({
  n,
  title,
  source,
  note,
  children,
}: {
  n: string;
  title: string;
  source: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-white/10 pb-4">
        <span className="font-mono text-[12px] text-white/40">{n}</span>
        <h2 className="font-display text-[22px] font-semibold tracking-[-0.01em]">
          {title}
        </h2>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4c86f4]/80">
          {source}
        </span>
      </div>
      <p className="mt-3 max-w-[58ch] text-[13px] leading-relaxed text-white/50">
        {note}
      </p>
      <div className="mt-6 overflow-hidden rounded-2xl border border-white/8 bg-white/[0.015]">
        {children}
      </div>
    </section>
  );
}
