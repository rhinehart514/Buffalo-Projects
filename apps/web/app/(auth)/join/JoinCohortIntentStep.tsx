"use client";

import type { FormEvent } from "react";

import { JoinPrivacyNote, JoinStepRail } from "./JoinShared";

import {
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { Textarea } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/types/domain";

const SKILL_OPTIONS: ReadonlyArray<{ value: SkillLevel; label: string }> = [
  { value: "new", label: "Just starting" },
  { value: "some", label: "Some experience" },
  { value: "experienced", label: "Experienced" },
];

export interface JoinApplicationValues {
  currentBuild: string;
  stuckOn: string;
  wantToLearnNext: string;
  canHelpWith: string;
  skillLevel: SkillLevel;
  availability: string;
  artifactUrl: string;
  artifactDescription: string;
}

export function JoinCohortIntentStep({
  values,
  onChange,
  onContinue,
  saving,
}: {
  values: JoinApplicationValues;
  onChange: <K extends keyof JoinApplicationValues>(
    key: K,
    value: JoinApplicationValues[K],
  ) => void;
  onContinue: () => void;
  saving: boolean;
}) {
  const canContinue = Boolean(
    values.currentBuild.trim() &&
    values.stuckOn.trim() &&
    values.wantToLearnNext.trim() &&
    values.canHelpWith.trim() &&
    values.availability.trim(),
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (canContinue && !saving) {
      onContinue();
    }
  };

  return (
    <div className="flex flex-col">
      <JoinStepRail current="application" />

      <AuthHeader
        eyebrow="First Buffalo cohort"
        title="Tell us what would make the room useful."
        description="We read every application and assemble a room of 4–6 builders by hand. GitHub is optional. A clear build and blocker matter more than a polished portfolio."
        className="mb-7 max-w-[600px]"
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Textarea
          id="cohort-current-build"
          label="What are you building?"
          placeholder="A product, research project, community, hardware prototype…"
          value={values.currentBuild}
          onChange={(event) => onChange("currentBuild", event.target.value)}
          rows={3}
          maxLength={500}
          disabled={saving}
          required
        />

        <Textarea
          id="cohort-stuck-on"
          label="What is blocking you right now?"
          placeholder="The specific decision, skill, or next step where help would change something"
          value={values.stuckOn}
          onChange={(event) => onChange("stuckOn", event.target.value)}
          rows={3}
          maxLength={500}
          disabled={saving}
          required
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Textarea
            id="cohort-want-learn"
            label="What do you want to learn next?"
            placeholder="A skill or direction you want to reach"
            value={values.wantToLearnNext}
            onChange={(event) =>
              onChange("wantToLearnNext", event.target.value)
            }
            rows={3}
            maxLength={500}
            disabled={saving}
            required
          />
          <Textarea
            id="cohort-can-help"
            label="What could you help someone else with?"
            placeholder="A skill, experience, or perspective you can share"
            value={values.canHelpWith}
            onChange={(event) => onChange("canHelpWith", event.target.value)}
            rows={3}
            maxLength={500}
            disabled={saving}
            required
          />
        </div>

        <fieldset
          className="flex flex-col gap-2"
          role="radiogroup"
          aria-labelledby="cohort-skill-level-label"
          disabled={saving}
        >
          <legend
            id="cohort-skill-level-label"
            className="text-sm font-medium text-foreground"
          >
            Where are you with this build?
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {SKILL_OPTIONS.map((option) => {
              const selected = values.skillLevel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange("skillLevel", option.value)}
                  disabled={saving}
                  className={cn(
                    "min-h-11 rounded-button border px-3 py-2 text-[13px] font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35",
                    "disabled:opacity-50",
                    selected
                      ? "border-foreground-secondary bg-muted/55 text-foreground"
                      : "border-border bg-muted/20 text-foreground-secondary hover:border-border-hover hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <AuthInput
          id="cohort-availability"
          type="text"
          label="When can you reliably meet?"
          placeholder="Weeknights after 6, Saturday mornings, flexible…"
          value={values.availability}
          onChange={(event) => onChange("availability", event.target.value)}
          maxLength={300}
          disabled={saving}
          required
        />

        <div className="border-t border-border pt-5">
          <p className="mb-4 text-[13px] font-medium text-foreground">
            Work sample{" "}
            <span className="font-normal text-foreground-tertiary">
              (optional)
            </span>
          </p>
          <div className="flex flex-col gap-4">
            <AuthInput
              id="cohort-artifact-url"
              type="url"
              label="Link"
              placeholder="A live URL, GitHub repo, document, or anything inspectable"
              value={values.artifactUrl}
              onChange={(event) => onChange("artifactUrl", event.target.value)}
              maxLength={1000}
              disabled={saving}
            />
            <Textarea
              id="cohort-artifact-description"
              label="Context"
              placeholder="What should we notice?"
              value={values.artifactDescription}
              onChange={(event) =>
                onChange("artifactDescription", event.target.value)
              }
              rows={2}
              maxLength={500}
              disabled={saving}
            />
          </div>
        </div>

        <AuthSubmitButton
          disabled={!canContinue || saving}
          isLoading={saving}
          loadingLabel="Saving…"
          className="mt-1"
        >
          Continue to contact
        </AuthSubmitButton>
      </form>

      <JoinPrivacyNote className="mt-6" />
    </div>
  );
}
