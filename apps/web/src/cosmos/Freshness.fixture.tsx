"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import { HoverGround } from "@/components/patterns/HoverGround";
import { Freshness } from "@/components/ui/Freshness";

const ROWS = [
  {
    title: "RN - Registered Nurse",
    meta: "Elderwood · Amherst",
    state: "new",
  },
  {
    title:
      "Senior Clinical Documentation Improvement Specialist, Health Information Management",
    meta: "Catholic Health System of Western New York · Buffalo",
    state: "current",
  },
  {
    title: "Grooming Salon Manager",
    meta: "Petco · Amherst · not seen since Nov 21",
    state: "stale",
  },
  {
    title: "Line Cook",
    meta: "Wegmans Food Markets · Amherst",
    state: "closed",
  },
] as const;

function FreshnessStates() {
  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives and patterns</p>
        <h1 className="mt-2 text-page font-medium">
          Freshness and HoverGround
        </h1>
      </header>

      <FixtureSection title="Freshness: every state, both sizes">
        <div className="flex flex-wrap items-center gap-6">
          {(["new", "current", "stale", "closed"] as const).map((state) => (
            <span key={state} className="flex items-center gap-2 text-body">
              <Freshness state={state} />
              <Freshness state={state} size="sm" />
              {state}
            </span>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection
        title="HoverGround: one ground glides between rows"
        note="Move the pointer down the list or tab through it. Long titles wrap; the ground follows each row's height."
      >
        <HoverGround className="rounded-card border border-transparent bg-card shadow-card p-2">
          <ol className="m-0 grid list-none p-0">
            {ROWS.map((row) => (
              <li
                key={row.title}
                data-listing=""
                className="flex items-center gap-3 rounded-menu p-3"
              >
                <Freshness state={row.state} />
                <a href="#row" className="grid min-w-0 gap-1">
                  <span className="text-body font-medium text-ink">
                    {row.title}
                  </span>
                  <span className="text-control text-ink-2">{row.meta}</span>
                </a>
              </li>
            ))}
          </ol>
        </HoverGround>
      </FixtureSection>

      <FixtureSection title="HoverGround: empty list">
        <HoverGround className="rounded-card border border-transparent bg-card shadow-card p-6">
          <p className="text-control text-ink-2">
            No roles here today. We checked 6 employer sites at 06:12.
          </p>
        </HoverGround>
      </FixtureSection>
    </Screen>
  );
}

export default <FreshnessStates />;
