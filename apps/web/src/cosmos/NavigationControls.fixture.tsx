"use client";

import { useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LayoutPanelLeft, Map, Sparkles } from "@/icons";

function NavigationControls() {
  const [view, setView] = useState("map");
  const [layers, setLayers] = useState(["jobs"]);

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
          Toggle and toggle groups
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle pressed aria-label="Interpret this result">
            <Sparkles aria-hidden /> Interpret
          </Toggle>
          <Toggle variant="outline" disabled>
            Unavailable
          </Toggle>
        </div>
        <ToggleGroup
          value={view}
          onValueChange={setView}
          aria-label="Result view"
        >
          <ToggleGroupItem value="map">
            <Map aria-hidden /> Map
          </ToggleGroupItem>
          <ToggleGroupItem value="list">
            <LayoutPanelLeft aria-hidden /> List
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          type="multiple"
          value={layers}
          onValueChange={setLayers}
          aria-label="Visible layers"
        >
          <ToggleGroupItem value="jobs">Jobs</ToggleGroupItem>
          <ToggleGroupItem value="events">Events</ToggleGroupItem>
          <ToggleGroupItem value="places">Places</ToggleGroupItem>
        </ToggleGroup>
      </section>
    </main>
  );
}

export default NavigationControls;
