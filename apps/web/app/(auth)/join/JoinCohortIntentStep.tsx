"use client";

import type { FormEvent } from "react";

import { JoinStepRail } from "./JoinShared";

import {
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/types/domain";

/**
 * Step 1 (cohort-first). The product leads with the room, not the record: before
 * a builder shows their work, they say what they're building and what they're
 * stuck on — the match signals that line them up for a cohort of 4–6. Captured
 * here into client state only; the Membership application is written in one pass
 * once auth exists (see screen.tsx `submitCohortApplication`). Skippable — a
 * record-only builder can pass straight to their work.
 */
const SKILL_OPTIONS: ReadonlyArray<{ value: SkillLevel; label: string }> = [
  { value: "new", label: "Just starting" },
  { value: "some", label: "Some experience" },
  { value: "experienced", label: "Experienced" },
];

export function JoinCohortIntentStep({
  currentBuild,
  setCurrentBuild,
  stuckOn,
  setStuckOn,
  skillLevel,
  setSkillLevel,
  wantToLearnNext,
  setWantToLearnNext,
  onContinue,
  onSkip,
  saving,
}: {
  currentBuild: string;
  setCurrentBuild: (next: string) => void;
  stuckOn: string;
  setStuckOn: (next: string) => void;
  skillLevel: SkillLevel;
  setSkillLevel: (next: SkillLevel) => void;
  wantToLearnNext: string;
  setWantToLearnNext: (next: string) => void;
  /** Advance to the work step, carrying the captured signals forward. */
  onContinue: () => void;
  /** Skip the room — go straight to building a record. */
  onSkip: () => void;
  saving: boolean;
}) {
  // The two signals the matcher needs (mirrors the cohort-apply contract). The
  // other two sharpen the match but never gate it.
  const canContinue =
    currentBuild.trim().length > 0 && stuckOn.trim().length > 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canContinue || saving) {
      return;
    }
    onContinue();
  };

  return (
    <div className="flex flex-col">
      <JoinStepRail current="room" />

      <AuthHeader
        title="Find your room"
        description="Buffalo Projects matches you into a cohort of 4–6 builders — paired on what you're making and what you're stuck on. Tell us, and we'll line you up."
        className="mb-6 max-w-[520px]"
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthInput
          id="cohort-current-build"
          type="text"
          label="What are you building?"
          placeholder="An app, a hardware project, a research tool, a community…"
          value={currentBuild}
          onChange={(e) => setCurrentBuild(e.target.value)}
          disabled={saving}
          required
        />

        <AuthInput
          id="cohort-stuck-on"
          type="text"
          label="What are you stuck on right now?"
          placeholder="Where you'd want people building alongside you"
          value={stuckOn}
          onChange={(e) => setStuckOn(e.target.value)}
          disabled={saving}
          required
        />

        <fieldset className="flex flex-col gap-1.5" disabled={saving}>
          <legend className="mb-1.5 block text-[13px] font-medium text-foreground-secondary">
            Where are you with it?
          </legend>
          <div
            className="flex gap-2"
            role="radiogroup"
            aria-label="Skill level"
          >
            {SKILL_OPTIONS.map((option) => {
              const selected = skillLevel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSkillLevel(option.value)}
                  disabled={saving}
                  className={cn(
                    "flex-1 rounded-button border px-3 py-2 text-[13px] font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:border-success",
                    "disabled:opacity-50",
                    selected
                      ? "border-success bg-success/12 text-foreground"
                      : "border-border bg-muted/20 text-foreground-secondary hover:border-border-hover hover:text-foreground active:bg-muted/40",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <AuthInput
          id="cohort-want-learn"
          type="text"
          label="What do you want to learn next? (optional)"
          placeholder="A skill or direction you're reaching for"
          value={wantToLearnNext}
          onChange={(e) => setWantToLearnNext(e.target.value)}
          disabled={saving}
        />

        <AuthSubmitButton
          disabled={!canContinue || saving}
          isLoading={saving}
          loadingLabel="Saving…"
          className="mt-1"
        >
          Continue
        </AuthSubmitButton>
      </form>

      <button
        type="button"
        onClick={onSkip}
        disabled={saving}
        className="mt-4 text-left text-[12px] text-foreground-secondary transition-colors hover:text-foreground disabled:opacity-50"
      >
        Skip — I&apos;ll just build my record
      </button>
    </div>
  );
}
