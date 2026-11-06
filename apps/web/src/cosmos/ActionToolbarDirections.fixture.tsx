"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { FilterToggleGroup } from "@/components/ui/Filter";
import { Input } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ArrowUpDown, Map, Plus, Search } from "@/icons";

type Collection = "all" | "jobs" | "events";

function Specimen({
  name,
  note,
  children,
}: {
  name: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-6 rounded-control bg-[var(--bp-surface)] p-6 shadow-[var(--bp-shadow-floating)] sm:p-6">
      <header className="grid gap-2">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">{name}</h2>
        <p className="max-w-[66ch] text-sm leading-6 text-[var(--bp-text-muted)]">
          {note}
        </p>
      </header>
      {children}
    </section>
  );
}

function InlineRegister() {
  const [collection, setCollection] = useState<Collection>("all");

  return (
    <Specimen
      name="A · Inline register"
      note="Search and scope read as one sentence. Best when the collection is the primary object and only one or two actions remain relevant."
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search current records</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--bp-text-faint)]"
          />
          <Input className="w-full pl-6" placeholder="Search current records" />
        </label>
        <FilterToggleGroup
          aria-label="Collection"
          value={collection}
          onValueChange={setCollection}
          className="shrink-0"
        >
          <Toggle variant="filter" value="all" size="sm">
            All
          </Toggle>
          <Toggle variant="filter" value="jobs" size="sm">
            Jobs
          </Toggle>
          <Toggle variant="filter" value="events" size="sm">
            Events
          </Toggle>
        </FilterToggleGroup>
      </div>
      <p className="text-xs text-[var(--bp-text-faint)]" aria-live="polite">
        Showing {collection === "all" ? "all records" : collection}.
      </p>
    </Specimen>
  );
}

function BoundedToolbar() {
  return (
    <Specimen
      name="B · Bounded toolbar"
      note="A quiet shared boundary makes a repeated command set discoverable. Best above a dense list, never as permanent page chrome."
    >
      <div
        role="toolbar"
        aria-label="Collection tools"
        className="flex flex-wrap items-center gap-2 rounded-control bg-[var(--bp-field-secondary)] p-6 shadow-[var(--bp-shadow-control)]"
      >
        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">Search the collection</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--bp-text-faint)]"
          />
          <Input
            className="w-full border-transparent bg-transparent pl-6 shadow-none"
            placeholder="Search the collection"
          />
        </label>
        <span
          aria-hidden
          className="hidden h-6 w-px bg-[var(--bp-border)] sm:block"
        />
        <Button variant="ghost" size="sm">
          <ArrowUpDown aria-hidden /> Sort
        </Button>
        <Button variant="ghost" size="sm">
          <Map aria-hidden /> Map
        </Button>
        <Button size="sm">
          <Plus aria-hidden /> Add
        </Button>
      </div>
    </Specimen>
  );
}

function ModeThenAction() {
  const [mode, setMode] = useState("list");

  return (
    <Specimen
      name="C · Mode, then action"
      note="View mode is isolated from the consequential action. Best when the same records have two legitimate spatial readings."
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ToggleGroup
          aria-label="View mode"
          value={mode}
          onValueChange={setMode}
          size="sm"
        >
          <ToggleGroupItem value="list">List</ToggleGroupItem>
          <ToggleGroupItem value="map">Map</ToggleGroupItem>
        </ToggleGroup>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm">
            Clear filters
          </Button>
          <Button size="sm">Open selected</Button>
        </div>
      </div>
      <div className="min-h-28 rounded-control bg-[var(--bp-field-secondary)] p-6 text-sm text-[var(--bp-text-muted)]">
        {mode === "list"
          ? "List mode gives source facts the reading order."
          : "Map mode gives geography the center of gravity."}
      </div>
    </Specimen>
  );
}

function Comparison() {
  return (
    <main className="mx-auto grid max-w-5xl gap-8 py-6">
      <header className="max-w-3xl">
        <p className="eyebrow-strong">Toolbar directions</p>
        <h1 className="mt-4 text-4xl font-semibold leading-none tracking-[-0.04em] sm:text-5xl">
          Choose how local controls gather.
        </h1>
        <p className="mt-4 text-sm leading-6 text-[var(--bp-text-muted)]">
          Three densities for the same capability. Compare reading order,
          wrapping, keyboard focus, and whether the boundary earns its space.
        </p>
      </header>
      <InlineRegister />
      <BoundedToolbar />
      <ModeThenAction />
    </main>
  );
}

export default {
  "00 · Compare all": <Comparison />,
  "A · Inline register": (
    <main className="mx-auto max-w-4xl py-6">
      <InlineRegister />
    </main>
  ),
  "B · Bounded toolbar": (
    <main className="mx-auto max-w-4xl py-6">
      <BoundedToolbar />
    </main>
  ),
  "C · Mode, then action": (
    <main className="mx-auto max-w-4xl py-6">
      <ModeThenAction />
    </main>
  ),
};
