"use client";

import type { CohortAvailability, CohortParticipation } from "@buffalo/schema";
import { Check } from "lucide-react";
import { type FormEvent, useState } from "react";

import { Button, ChoiceCard, Input, Textarea } from "@/components/ui-next";
import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";

type SubmissionStatus = "idle" | "submitting" | "success" | "error";

const PARTICIPATION_OPTIONS = [
  {
    value: "in_person",
    label: "In person",
    description: `Meet with the group in ${IN_PERSON_COHORT.area}.`,
  },
  {
    value: "virtual",
    label: "Virtual",
    description: "Join from wherever you are.",
  },
  { value: "either", label: "Either", description: "Both could work for me." },
] satisfies ReadonlyArray<{
  value: CohortParticipation;
  label: string;
  description: string;
}>;

const AVAILABILITY_OPTIONS = [
  { value: "weekday_morning", label: "Weekday mornings" },
  { value: "weekday_afternoon", label: "Weekday afternoons" },
  { value: "weekday_evening", label: "Weekday evenings" },
  { value: "weekend", label: "Weekends" },
  { value: "flexible", label: "I’m flexible" },
] satisfies ReadonlyArray<{
  value: CohortAvailability;
  label: string;
}>;

interface CohortInterestFormProps {
  source?: "landing" | "calendar";
}

/**
 * Shared cohort intake. Participation and availability stay with the person so
 * each group can be shaped around real demand.
 */
export function CohortInterestForm({
  source = "landing",
}: CohortInterestFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [exploration, setExploration] = useState("");
  const [participation, setParticipation] =
    useState<CohortParticipation | null>(null);
  const [availability, setAvailability] = useState<CohortAvailability[]>([]);
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<SubmissionStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  function toggleAvailability(value: CohortAvailability) {
    setAvailability((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!participation || availability.length === 0) {
      setStatus("error");
      setError(
        "Choose how you’d take part and at least one time that may work.",
      );
      return;
    }

    setStatus("submitting");

    try {
      const response = await fetch(
        source === "calendar"
          ? "/api/cohort-interest/calendar"
          : "/api/cohort-interest",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            participation,
            availability,
            exploration,
            communicationConsent,
            company,
          }),
        },
      );

      if (!response.ok) {
        throw new Error("request_failed");
      }

      setStatus("success");
    } catch {
      setStatus("error");
      setError("We couldn’t save your answers. Please try again.");
    }
  }

  if (status === "success") {
    return (
      <div role="status" className="py-4">
        <Check className="size-5 text-success" aria-hidden />
        <p className="mt-4 text-lg font-semibold text-foreground">
          Thanks. We have your availability.
        </p>
        <p className="mt-2 max-w-[48ch] text-sm leading-relaxed text-foreground-secondary">
          Once a group comes together, we’ll email you with the format, time,
          and next steps.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="cohort-name"
          name="name"
          label="Name"
          required
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your name"
        />
        <Input
          id="cohort-email"
          name="email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          How would you want to take part?
        </legend>
        <div
          role="radiogroup"
          aria-label="Participation"
          className="mt-2 grid gap-2 sm:grid-cols-3"
        >
          {participation ? (
            <input type="hidden" name="participation" value={participation} />
          ) : null}
          {PARTICIPATION_OPTIONS.map((option) => {
            const selected = participation === option.value;

            return (
              <ChoiceCard
                key={option.value}
                role="radio"
                aria-checked={selected}
                selected={selected}
                title={option.label}
                description={option.description}
                onClick={() => setParticipation(option.value)}
              />
            );
          })}
        </div>
      </fieldset>

      <Textarea
        id="cohort-exploration"
        name="exploration"
        label="What would you want help moving forward?"
        required
        rows={4}
        maxLength={280}
        value={exploration}
        onChange={(event) => setExploration(event.target.value)}
        placeholder="A bottleneck, decision, project, or problem you’re working through"
        className="min-h-28 resize-y"
        helperText={`${exploration.length}/280`}
      />

      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          When could you usually meet?
        </legend>
        <p className="mt-1 text-xs text-foreground-secondary">
          Choose anything that may work. We’ll set dates and times with the
          group.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {availability.map((value) => (
            <input
              key={value}
              type="hidden"
              name="availability"
              value={value}
            />
          ))}
          {AVAILABILITY_OPTIONS.map((option) => {
            const selected = availability.includes(option.value);
            return (
              <ChoiceCard
                key={option.value}
                role="checkbox"
                aria-checked={selected}
                selected={selected}
                title={option.label}
                indicatorVariant="checkbox"
                indicatorPosition="end"
                onClick={() => toggleAvailability(option.value)}
              />
            );
          })}
        </div>
      </fieldset>

      <label className="flex items-start gap-3 text-sm leading-relaxed text-foreground-secondary">
        <input
          type="checkbox"
          name="communicationConsent"
          required
          checked={communicationConsent}
          onChange={(event) => setCommunicationConsent(event.target.checked)}
          className="mt-1 size-4 shrink-0 accent-white"
        />
        <span>
          I agree to receive email about Buffalo Projects cohorts. I can
          unsubscribe at any time.
        </span>
      </label>

      <div className="sr-only" aria-hidden="true">
        <label htmlFor="cohort-company">Company</label>
        <input
          id="cohort-company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
        />
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" isLoading={status === "submitting"}>
          Share my availability
        </Button>
        <p className="text-xs leading-relaxed text-foreground-tertiary">
          This helps us plan. It doesn’t reserve a seat.
        </p>
      </div>
    </form>
  );
}
