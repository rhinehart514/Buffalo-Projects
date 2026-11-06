"use client";

import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { Tag } from "@/components/ui/Tag";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";

function FixtureSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-[var(--bp-border)] pt-6">
      <h2 className="text-sm font-semibold text-[var(--bp-text-muted)]">
        {title}
      </h2>
      {children}
    </section>
  );
}

function AllControls() {
  const [selected, setSelected] = useState("Jobs");
  const [updatesEnabled, setUpdatesEnabled] = useState(true);

  return (
    <main className="mx-auto grid max-w-4xl gap-8 py-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--bp-text-muted)]">
          Primitives
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Controls and states</h1>
      </header>

      <FixtureSection title="Buttons">
        <div className="flex flex-wrap items-center gap-4">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button disabled>Disabled</Button>
          <Button status="pending">Saving</Button>
          <Button status="success">Saved</Button>
        </div>
      </FixtureSection>

      <FixtureSection title="Metadata and selection">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Primary</Badge>
          <Badge variant="success" appearance="light">
            Verified
          </Badge>
          <Badge variant="warning" appearance="light">
            Needs source
          </Badge>
          <Tag tone="muted">Source-backed</Tag>
          <Tag onRemove={() => undefined}>Buffalo</Tag>
          {["Jobs", "Events", "Places"].map((label) => (
            <Toggle
              variant="chip"
              key={label}
              pressed={selected === label}
              onPressedChange={() => setSelected(label)}
            >
              {label}
            </Toggle>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection title="Fields">
        <div className="grid max-w-lg gap-6">
          <Field.Root>
            <Field.Label>What are you trying to move forward?</Field.Label>
            <Field.Control placeholder="Describe the work in ordinary language" />
            <Field.Description>
              Your first result remains unsaved until you choose to keep it.
            </Field.Description>
          </Field.Root>
          <Input aria-label="Source URL" placeholder="https://source.example" />
          <Textarea
            aria-label="Project context"
            rows={4}
            placeholder="Add useful constraints or context"
          />
        </div>
      </FixtureSection>

      <FixtureSection title="Boolean controls">
        <div className="grid max-w-lg gap-4">
          <Checkbox
            defaultChecked
            label="Include current local opportunities"
            description="Results retain their source and observation time."
          />
          <Checkbox
            label="Share private Project context"
            error="Explicit permission is required."
          />
          <div className="flex min-h-11 items-center justify-between gap-4 text-sm">
            <span>Receive meaningful-change updates</span>
            <Switch
              checked={updatesEnabled}
              onChange={setUpdatesEnabled}
              label="Receive meaningful-change updates"
            />
          </div>
        </div>
      </FixtureSection>
    </main>
  );
}

export default AllControls;
