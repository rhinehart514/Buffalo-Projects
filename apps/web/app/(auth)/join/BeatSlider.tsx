"use client";

// Beat 2 — register slider + one intent question. Sits OVER live compute (the
// synthesis fetch fired on paste submit is running while the builder answers),
// so it is value-adjacent, not friction. The slider is the honest latency
// filler. Intent flavors the reveal + feeds routing later.

import { useState } from "react";

import { SynthesisSlider } from "./SynthesisSlider";

import { Button } from "@/components/ui-next";
import { cn } from "@/lib/utils";

// One light, separate signal — "what you want". Not buckets of identity; a
// forward-looking flavor the artifacts can't carry.
const INTENTS: ReadonlyArray<{ id: string; label: string }> = [
  { id: "opportunities", label: "Find opportunities" },
  { id: "show-work", label: "Show what I shipped" },
  { id: "hiring", label: "Get hired" },
  { id: "build-team", label: "Find people to build with" },
  { id: "just-looking", label: "Just exploring" },
];

export function BeatSlider({
  register,
  onRegisterChange,
  intent,
  onIntentChange,
  onContinue,
}: {
  register: number;
  onRegisterChange: (next: number) => void;
  intent: string | null;
  onIntentChange: (next: string | null) => void;
  onContinue: () => void;
}) {
  const [touched, setTouched] = useState(false);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <p className="eyebrow">While that reads</p>
        <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
          Where are you at?
        </h2>
        <p className="max-w-[34rem] text-[15px] leading-relaxed text-foreground-secondary">
          No wrong answer. Just starting out is chapter one, not the bottom of a
          ladder.
        </p>
      </div>

      <SynthesisSlider
        aria-label="Where are you at as a builder"
        value={register}
        onChange={(v) => {
          setTouched(true);
          onRegisterChange(v);
        }}
        minLabel="Just starting"
        maxLabel="Established"
        className="max-w-[34rem]"
      />

      <div className="flex flex-col gap-3">
        <p className="text-[13px] font-medium text-foreground-secondary">
          What do you want out of this?
        </p>
        <div className="flex flex-wrap gap-2">
          {INTENTS.map((opt) => {
            const selected = intent === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onIntentChange(selected ? null : opt.id)}
                aria-pressed={selected}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-[13px] transition-colors focus-blue",
                  selected
                    ? "border-success bg-success/10 text-foreground"
                    : "border-border text-foreground-secondary hover:border-border-hover hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" variant="primary" size="lg" onClick={onContinue}>
          {touched || intent
            ? "Watch it come together"
            : "Skip — watch it work"}
        </Button>
      </div>
    </div>
  );
}
