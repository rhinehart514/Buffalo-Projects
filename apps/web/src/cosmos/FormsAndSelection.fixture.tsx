"use client";

import { useState } from "react";

import { Checkbox } from "@/components/ui/Checkbox";
import {
  CheckboxChoiceCard,
  RadioChoiceCard,
  RadioChoiceGroup,
} from "@/components/ui/ChoiceCard";
import { Field } from "@/components/ui/Field";
import { FilterToggleGroup } from "@/components/ui/Filter";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";

function FormsAndSelection() {
  const [route, setRoute] = useState("make");
  const [filter, setFilter] = useState("all");

  return (
    <main className="mx-auto grid max-w-4xl gap-10 py-6">
      <header>
        <p className="eyebrow-strong">Forms and selection</p>
        <h1 className="mt-2 text-page font-medium">
          Input with explicit state and authority
        </h1>
      </header>

      <section className="grid max-w-xl gap-6" aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="text-title font-medium">
          Fields
        </h2>
        <Field.Root>
          <Field.Label>Project</Field.Label>
          <Field.Control placeholder="What are you trying to make happen?" />
          <Field.Description>
            Describe the work without classifying it first.
          </Field.Description>
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Source URL</Field.Label>
          <Input aria-invalid placeholder="https://" />
          <Field.Error match>Enter a complete public URL.</Field.Error>
        </Field.Root>
        <Field.Root>
          <Field.Label>Useful context</Field.Label>
          <Textarea
            rows={4}
            placeholder="Constraints, timing, and what changed"
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>Area</Field.Label>
          <Select.Root defaultValue="buffalo">
            <Select.Trigger>
              <Select.Value placeholder="Choose an area" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Group>
                    <Select.GroupLabel>Western New York</Select.GroupLabel>
                    <Select.Item value="buffalo">Buffalo</Select.Item>
                    <Select.Item value="niagara">Niagara Falls</Select.Item>
                    <Select.Item value="remote">Remote in New York</Select.Item>
                  </Select.Group>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      </section>

      <section className="grid max-w-xl gap-4" aria-labelledby="checks-heading">
        <h2 id="checks-heading" className="text-title font-medium">
          Checks and switches
        </h2>
        <Checkbox
          defaultChecked
          label="Include current Jobs"
          description="Source-owned application paths remain external."
        />
        <Checkbox
          indeterminate
          label="Include Events"
          description="Some occurrence filters are selected."
        />
        <Checkbox
          disabled
          label="Share private Project context"
          description="Requires deliberate owner permission."
        />
        <div className="flex min-h-11 items-center justify-between gap-4 text-body">
          <span>Watch meaningful changes</span>
          <Switch label="Watch meaningful changes" defaultChecked />
        </div>
      </section>

      <section
        className="grid max-w-xl gap-4"
        aria-labelledby="choices-heading"
      >
        <h2 id="choices-heading" className="text-title font-medium">
          Choice cards
        </h2>
        <RadioChoiceGroup
          value={route}
          onValueChange={setRoute}
          aria-label="Starting direction"
        >
          <RadioChoiceCard
            value="make"
            title="Make something"
            description="Move an idea or unfinished Project forward."
          />
          <RadioChoiceCard
            value="find"
            title="Find something"
            description="Explore current source-backed local paths."
          />
          <RadioChoiceCard
            value="join"
            title="Join something"
            description="Find a time-bound event or working room."
          />
        </RadioChoiceGroup>
        <CheckboxChoiceCard
          defaultChecked
          title="Keep this result active"
          description="Choose continuity only after the first result is useful."
          indicatorPosition="end"
        />
      </section>

      <section className="grid gap-4" aria-labelledby="filters-heading">
        <h2 id="filters-heading" className="text-title font-medium">
          Exclusive and independent filters
        </h2>
        <FilterToggleGroup
          value={filter}
          onValueChange={setFilter}
          aria-label="Record type"
        >
          <Toggle variant="filter" value="all">
            All
          </Toggle>
          <Toggle variant="filter" value="jobs">
            Jobs
          </Toggle>
          <Toggle variant="filter" value="events">
            Events
          </Toggle>
        </FilterToggleGroup>
        <div className="flex flex-wrap gap-2">
          <Toggle variant="filter" defaultPressed size="sm">
            Open now
          </Toggle>
          <Toggle variant="filter" size="sm">
            This week
          </Toggle>
          <Toggle variant="filter" size="sm" disabled>
            Verified owner
          </Toggle>
        </div>
      </section>
    </main>
  );
}

export default FormsAndSelection;
