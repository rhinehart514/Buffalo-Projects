"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { RadioChoiceCard, RadioChoiceGroup } from "@/components/ui/ChoiceCard";
import { Check } from "@/icons";

type Direction = "register" | "tiles" | "disclosure";
type StartingDirection = "make" | "find" | "join";

interface DirectionSpecimenProps {
  children: ReactNode;
  description: string;
  name: string;
  reference: string;
  risk: string;
}

const options = [
  {
    value: "make",
    number: "01",
    title: "Make something",
    description: "Move an idea or unfinished Project forward.",
  },
  {
    value: "find",
    number: "02",
    title: "Find something",
    description: "Explore current source-backed local paths.",
  },
  {
    value: "join",
    number: "03",
    title: "Join something",
    description: "Find a time-bound event or working room.",
  },
] as const;

function DirectionSpecimen({
  children,
  description,
  name,
  reference,
  risk,
}: DirectionSpecimenProps) {
  return (
    <section className="grid gap-6 rounded-control bg-[var(--bp-surface)] p-6 shadow-[var(--bp-shadow-floating)] sm:p-6">
      <header className="grid gap-2">
        <h2 className="text-xl font-semibold tracking-[-0.02em]">{name}</h2>
        <p className="max-w-[64ch] text-sm leading-6 text-[var(--bp-text-muted)]">
          {description}
        </p>
        <p className="max-w-[64ch] text-xs leading-5 text-[var(--bp-text-faint)]">
          {reference} Risk: {risk}
        </p>
      </header>
      {children}
    </section>
  );
}

function RegisterDirection() {
  const [value, setValue] = useState<StartingDirection>("make");

  return (
    <DirectionSpecimen
      name="A · Continuous Register"
      description="One bounded decision surface. Dividers establish the set; a left signal bar makes the active row legible before the radio is noticed."
      reference="Grounded in Cleo and Revolut Business: compact options read as one decision, not three unrelated cards."
      risk="Long descriptions can make divider rhythm uneven."
    >
      <RadioChoiceGroup
        value={value}
        onValueChange={setValue}
        aria-label="Starting direction"
        className="overflow-hidden rounded-control bg-[var(--bp-field-secondary)] p-6"
      >
        {options.map((option) => (
          <RadioChoiceCard
            key={option.value}
            value={option.value}
            title={option.title}
            description={option.description}
            indicatorPosition="end"
            className="relative rounded-control border-transparent bg-transparent py-6 pl-6 shadow-none before:absolute before:inset-y-3 before:left-1.5 before:w-0.5 before:rounded-control before:bg-transparent hover:bg-[var(--bp-surface-highlight)] data-[checked]:border-transparent data-[checked]:bg-[var(--bp-surface)] data-[checked]:ring-0 data-[checked]:shadow-[var(--bp-shadow-control)] data-[checked]:before:bg-[var(--bp-signal-active)]"
          />
        ))}
      </RadioChoiceGroup>
    </DirectionSpecimen>
  );
}

function TileDirection() {
  const [value, setValue] = useState<StartingDirection>("make");

  return (
    <DirectionSpecimen
      name="B · Parallel Paths"
      description="Three equal paths can be scanned and compared at once. Large ordinals carry identity; selection is a darker, inset field rather than a pale wash."
      reference="Grounded in Typeform and Remote: spatial comparison makes a small, stable set feel intentional."
      risk="It needs a one-column mobile composition and is wrong for more than four options."
    >
      <RadioChoiceGroup
        value={value}
        onValueChange={setValue}
        aria-label="Starting direction"
        className="grid gap-2 sm:grid-cols-3"
      >
        {options.map((option) => (
          <RadioChoiceCard
            key={option.value}
            value={option.value}
            title={
              <span className="grid gap-6">
                <span className="font-mono text-xs font-medium text-[var(--bp-text-faint)]">
                  {option.number}
                </span>
                <span>{option.title}</span>
              </span>
            }
            description={option.description}
            indicatorPosition="end"
            className="min-h-48 items-start rounded-control border-transparent bg-[var(--bp-field-secondary)] p-6 shadow-none hover:bg-[var(--bp-surface-highlight)] data-[checked]:border-transparent data-[checked]:bg-[var(--bp-text)] data-[checked]:text-[var(--bp-field)] data-[checked]:ring-0 data-[checked]:shadow-[var(--bp-shadow-floating)] data-[checked]:[&_[data-slot=choice-card-description]]:text-[color-mix(in_srgb,var(--bp-field)_72%,transparent)] data-[checked]:[&_[data-slot=choice-card-title]_span]:text-[var(--bp-field)]"
          />
        ))}
      </RadioChoiceGroup>
    </DirectionSpecimen>
  );
}

function DisclosureDirection() {
  const [value, setValue] = useState<StartingDirection>("make");

  return (
    <DirectionSpecimen
      name="C · Selected Path Opens"
      description="The list stays quiet until a choice is made. The chosen path expands its explanation in place, turning selection into a small act of commitment."
      reference="Grounded in Garmin's decisive row state, with progressive disclosure adapted to Buffalo's content-first hierarchy."
      risk="The vertical shift is unsuitable when users repeatedly switch options to compare details."
    >
      <RadioChoiceGroup
        value={value}
        onValueChange={setValue}
        aria-label="Starting direction"
        className="gap-0 border-y border-[var(--bp-border)]"
      >
        {options.map((option) => (
          <RadioChoiceCard
            key={option.value}
            value={option.value}
            title={
              <span className="flex items-baseline gap-4">
                <span className="w-6 font-mono text-xs font-medium text-[var(--bp-text-faint)]">
                  {option.number}
                </span>
                <span>{option.title}</span>
              </span>
            }
            description={option.description}
            indicatorPosition="end"
            className="rounded-control border-x-0 border-b border-t-0 border-[var(--bp-border)] bg-transparent px-6 py-6 shadow-none last:border-b-0 hover:bg-transparent hover:pl-6 data-[checked]:border-[var(--bp-border)] data-[checked]:bg-transparent data-[checked]:py-6 data-[checked]:ring-0 data-[checked]:shadow-none [&_[data-slot=choice-card-description]]:hidden [&_[data-slot=choice-card-description]]:pl-6 data-[checked]:[&_[data-slot=choice-card-description]]:block data-[checked]:[&_[data-slot=choice-card-title]]:text-[var(--bp-signal-ink)]"
          />
        ))}
      </RadioChoiceGroup>
    </DirectionSpecimen>
  );
}

const directionComponents = {
  register: RegisterDirection,
  tiles: TileDirection,
  disclosure: DisclosureDirection,
} as const;

function Comparison() {
  const [selected, setSelected] = useState<Direction | null>(null);

  return (
    <main className="mx-auto grid max-w-5xl gap-8 py-6">
      <header className="max-w-3xl">
        <p className="eyebrow-strong">Choice-card structure study</p>
        <h1 className="mt-4 text-4xl font-semibold leading-none tracking-[-0.04em] sm:text-5xl">
          Three ways to make one choice.
        </h1>
        <p className="mt-4 text-sm leading-6 text-[var(--bp-text-muted)]">
          The content, palette, accessible radio semantics, focus treatment, and
          minimum target size stay fixed. Only the structure and resulting scan
          behavior change.
        </p>
      </header>

      {(
        [
          ["register", RegisterDirection],
          ["tiles", TileDirection],
          ["disclosure", DisclosureDirection],
        ] as const
      ).map(([direction, Specimen]) => (
        <div key={direction} className="grid gap-4">
          <Specimen />
          <Button
            variant="ghost"
            size="sm"
            className={`justify-self-start rounded-control px-6 shadow-none hover:!translate-y-0 active:!scale-[0.98] ${selected === direction ? "bg-[var(--bp-text)] text-[var(--bp-field)]" : "bg-[var(--bp-field-secondary)] text-[var(--bp-text)]"}`}
            onClick={() => setSelected(direction)}
          >
            {selected === direction ? (
              <>
                <Check aria-hidden /> Selected
              </>
            ) : (
              `Choose ${direction}`
            )}
          </Button>
        </div>
      ))}

      <p aria-live="polite" className="text-sm text-[var(--bp-text-muted)]">
        {selected
          ? `${selected} selected for this comparison. Tell me A, B, or C to promote it into the foundation.`
          : "No direction selected. Try pointer, keyboard, and narrow-width behavior before choosing."}
      </p>
    </main>
  );
}

function IsolatedDirection({ direction }: { direction: Direction }) {
  const Specimen = directionComponents[direction];
  return (
    <main className="mx-auto max-w-3xl py-6">
      <Specimen />
    </main>
  );
}

const choiceCardDirections = {
  "00 · Compare all": <Comparison />,
  "A · Continuous Register": <IsolatedDirection direction="register" />,
  "B · Parallel Paths": <IsolatedDirection direction="tiles" />,
  "C · Selected Path Opens": <IsolatedDirection direction="disclosure" />,
};

export default choiceCardDirections;
