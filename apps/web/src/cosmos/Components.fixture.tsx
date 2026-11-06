"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { RadioChoiceCard, RadioChoiceGroup } from "@/components/ui/ChoiceCard";
import { ConfirmDialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { Tag } from "@/components/ui/Tag";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import { ArrowRight, Check, Settings } from "@/icons";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-8 border-t border-border pt-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-xl font-medium tracking-tight">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">
          {description}
        </p>
      </div>
      <div className="grid min-w-0 gap-4">{children}</div>
    </section>
  );
}

export default function Components() {
  const [material, setMaterial] = useState("public");
  const [visibility, setVisibility] = useState("private");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.toggle("dark", material === "workspace");
    return () => {
      root.classList.toggle("dark", wasDark);
    };
  }, [material]);
  return (
    <main
      className="bp-system mx-auto grid max-w-6xl gap-8 p-0 text-foreground"
      data-material={material}
    >
      <header className="grid gap-8 md:grid-cols-[1fr_20rem] md:items-end">
        <div>
          <h1 className="text-4xl font-medium tracking-[-0.04em] sm:text-5xl">
            Buffalo, by design.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-foreground-secondary">
            One component system. Clear actions, quiet surfaces, and room to
            think.
          </p>
          <p className="mt-4 text-sm text-foreground-secondary">
            Interactive examples. Nothing here publishes or saves your data.
          </p>
        </div>
        <SegmentedControl
          label="Appearance"
          options={[
            { value: "public", label: "Light" },
            { value: "workspace", label: "Dark" },
          ]}
          value={material}
          onValueChange={setMaterial}
        />
      </header>
      <Section
        title="Actions"
        description="One clear next step. Utility actions stay quiet; status stays attached to the action."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setDialogOpen(true)}>
            Continue <ArrowRight />
          </Button>
          <Button variant="secondary" onClick={() => setConfirmed(false)}>
            Reset example
          </Button>
          <Button variant="ghost" onClick={() => setDialogOpen(true)}>
            Review details
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="More actions"
                />
              }
            >
              <Settings />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => setDialogOpen(true)}>
                Review example
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                Publish (unavailable)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled>Unavailable</Button>
          <Button status="pending">Saving example</Button>
          <Button status="success">Saved example</Button>
        </div>
        {confirmed && (
          <Alert variant="success" title="Example confirmed">
            The dialog closed. No data was saved.
          </Alert>
        )}
      </Section>
      <Section
        title="Fields"
        description="Labels remain visible. Help and recovery sit beside the field they explain."
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <Field.Root>
            <Field.Label>Project name</Field.Label>
            <Input placeholder="What are you making?" />
            <Field.Description>You can change this later.</Field.Description>
          </Field.Root>
          <Field.Root invalid>
            <Field.Label>Project URL</Field.Label>
            <Input defaultValue="buffalo" />
            <Field.Error match>
              Enter a full URL, starting with https://.
            </Field.Error>
          </Field.Root>
        </div>
        <Field.Root>
          <Field.Label>What would help?</Field.Label>
          <Textarea
            placeholder="A question, a useful introduction, or the next thing to try."
            rows={3}
          />
          <Field.Description>
            This example stays in this browser tab.
          </Field.Description>
        </Field.Root>
        <Field.Root>
          <Field.Label nativeLabel={false}>Show results for</Field.Label>
          <Select.Root
            defaultValue="jobs"
            items={{ jobs: "Jobs", events: "Events", all: "Everything" }}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="all">Everything</Select.Item>
                  <Select.Item value="jobs">Jobs</Select.Item>
                  <Select.Item value="events">Events</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      </Section>
      <Section
        title="Selection"
        description="A choice is visible in its surface and indicator. Color reinforces the state."
      >
        <RadioChoiceGroup
          aria-label="Example visibility"
          value={visibility}
          onValueChange={setVisibility}
        >
          <RadioChoiceCard
            value="private"
            title="Private"
            description="Only you can see the work."
            indicatorPosition="end"
          />
          <RadioChoiceCard
            value="shared"
            title="Shared by link"
            description="People with your link can view it."
            indicatorPosition="end"
          />
        </RadioChoiceGroup>
        <div className="flex flex-wrap gap-2">
          <Toggle variant="chip" defaultPressed>
            Jobs
          </Toggle>
          <Toggle variant="chip">Events</Toggle>
          <Tag>Buffalo</Tag>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-border pt-6">
          <div>
            <p className="font-medium">Email updates</p>
            <p className="mt-2 text-sm text-foreground-secondary">
              An example of a reversible preference.
            </p>
          </div>
          <Switch label="Email updates" defaultChecked />
        </div>
        <Checkbox
          label="Keep this example selected"
          description="The checkbox and its label share one accessible field."
          defaultChecked
        />
      </Section>
      <Section
        title="Surfaces"
        description="Content carries the hierarchy. A boundary appears when it groups one inspectable object."
      >
        <Card>
          <div className="flex items-start justify-between gap-6">
            <div>
              <CardTitle>A place to keep your work</CardTitle>
              <CardDescription>
                Names, context, and the next useful step.
              </CardDescription>
            </div>
            <Check className="size-4 shrink-0 text-success" />
          </div>
        </Card>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">Private</Badge>
          <Badge variant="success">Ready</Badge>
          <Badge variant="warning">Needs review</Badge>
        </div>
        <EmptyState
          title="Nothing saved yet"
          description="Save a useful Job or Event when you find one."
        />
        <Alert variant="destructive" title="This source is unavailable">
          Try again later. Your current work is still here.
        </Alert>
        <div
          aria-busy="true"
          aria-label="Loading example"
          className="grid gap-4"
        >
          <Skeleton variant="title" />
          <Skeleton variant="text" />
          <Skeleton variant="text" className="w-2/3" />
        </div>
      </Section>
      <footer className="border-t border-border pt-8 text-sm text-foreground-secondary">
        Inter · 400 / 500 / 600 · 8px grid · compact controls · 24px containers
        and corners · Buffalo blue
      </footer>
      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Confirm this example?"
        description="This demonstrates the confirmation pattern. No account, project, or public record will change."
        confirmLabel="Confirm example"
        onConfirm={() => {
          setConfirmed(true);
          setDialogOpen(false);
        }}
      />
    </main>
  );
}
