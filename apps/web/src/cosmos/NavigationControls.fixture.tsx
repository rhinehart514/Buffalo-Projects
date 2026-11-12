"use client";

import { useState } from "react";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
        <h1 className="mt-2 text-3xl font-semibold">
          Stable views and local display choices
        </h1>
      </header>

      <section className="grid gap-4" aria-labelledby="tabs-heading">
        <h2 id="tabs-heading" className="text-lg font-semibold">
          Tabs
        </h2>
        <Tabs defaultValue="now">
          <TabsList aria-label="Buffalo intelligence view">
            <TabsTrigger value="now">Buffalo now</TabsTrigger>
            <TabsTrigger value="saved">Saved</TabsTrigger>
            <TabsTrigger value="changes">Changes</TabsTrigger>
            <TabsTrigger value="private" disabled>
              Private work
            </TabsTrigger>
          </TabsList>
          <TabsContent
            value="now"
            className="max-w-xl text-sm text-foreground-secondary"
          >
            Current source-backed Jobs, Events, Organizations, and Places.
          </TabsContent>
          <TabsContent
            value="saved"
            className="max-w-xl text-sm text-foreground-secondary"
          >
            Records deliberately saved on this device.
          </TabsContent>
          <TabsContent
            value="changes"
            className="max-w-xl text-sm text-foreground-secondary"
          >
            Material changes since the last observation.
          </TabsContent>
        </Tabs>
      </section>

      <section className="grid gap-4" aria-labelledby="toggle-heading">
        <h2 id="toggle-heading" className="text-lg font-semibold">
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
