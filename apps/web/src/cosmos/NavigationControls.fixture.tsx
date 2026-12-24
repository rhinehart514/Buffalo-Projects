"use client";

import { useState } from "react";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Toggle } from "@/components/ui/toggle";
import { Sparkles } from "@/icons";

const LAYERS = ["jobs", "events", "places"] as const;
const LAYER_LABELS: Record<(typeof LAYERS)[number], string> = {
  jobs: "Jobs",
  events: "Events",
  places: "Places",
};

function NavigationControls() {
  const [view, setView] = useState<"map" | "list">("map");
  const [layers, setLayers] = useState<string[]>(["jobs"]);

  return (
    <main className="mx-auto grid max-w-4xl gap-10 py-6">
      <header>
        <p className="eyebrow-strong">Navigation controls</p>
        <h1 className="mt-2 text-page font-medium">
          Stable views and local display choices
        </h1>
      </header>

      <section className="grid gap-4" aria-labelledby="toggle-heading">
        <h2 id="toggle-heading" className="text-title font-medium">
          Filters and segmented choices
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle variant="filter" pressed aria-label="Interpret this result">
            <Sparkles aria-hidden /> Interpret
          </Toggle>
          <Toggle variant="filter" disabled>
            Unavailable
          </Toggle>
        </div>
        <SegmentedControl
          label="Result view"
          value={view}
          onValueChange={setView}
          options={[
            { value: "map", label: "Map" },
            { value: "list", label: "List" },
          ]}
          className="max-w-xs"
        />
        <div
          role="group"
          aria-label="Visible layers"
          className="flex flex-wrap gap-2"
        >
          {LAYERS.map((layer) => (
            <Toggle
              variant="filter"
              key={layer}
              pressed={layers.includes(layer)}
              onPressedChange={(pressed) =>
                setLayers((current) =>
                  pressed
                    ? [...current, layer]
                    : current.filter((value) => value !== layer),
                )
              }
            >
              {LAYER_LABELS[layer]}
            </Toggle>
          ))}
        </div>
      </section>
    </main>
  );
}

export default NavigationControls;
