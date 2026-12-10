"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import { DeadlineTile } from "@/components/ui/DeadlineTile";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";

function Deadlines() {
  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives and patterns</p>
        <h1 className="mt-2 text-page font-medium">
          DeadlineTile and PlaceBand
        </h1>
      </header>
      <FixtureSection title="DeadlineTile: days left, one day, today">
        <div className="grid max-w-xl gap-3">
          <DeadlineTile
            days={32}
            title="Luminate"
            detail="$100K at start · apply by Jan 11"
          />
          <DeadlineTile
            days={1}
            title="apply by Dec 11"
            detail="On statejobs.ny.gov"
          />
          <DeadlineTile
            days={0}
            title="Reach East closes"
            detail="Up to $5,000"
          />
        </div>
      </FixtureSection>
      <FixtureSection title="PlaceBand: a list's ink band, a record's colour cover">
        <div className="grid gap-12">
          <PlaceBand photo={landmarkPhoto("grain-elevators")} />
          <PlaceBand photo={landmarkPhoto("sheas")} tone="color" size="cover" />
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default <Deadlines />;
