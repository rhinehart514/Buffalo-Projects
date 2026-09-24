"use client";

import type { CohortAvailability, CohortGroup } from "@buffalo/schema";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { forgetCohortMembership } from "@/components/public/cohort/useCohortMembership";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_MEETING_TIME } from "@/incubator/weeklyNight";
import AnalyticsService from "@/services/analyticsService";

type SubmissionStatus = "idle" | "submitting" | "error";
type IntakeStage = "registration" | "planning" | "planning-saved";

const EVENING_OPTIONS = [
  { value: "tuesday_evening", label: "Tuesday evenings" },
  { value: "wednesday_evening", label: "Wednesday evenings" },
  { value: "thursday_evening", label: "Thursday evenings" },
  { value: "flexible", label: "I’m not sure yet" },
] satisfies ReadonlyArray<{
  value: CohortAvailability;
  label: string;
}>;

interface CohortInterestFormProps {
  source?: "landing" | "map";
  compact?: boolean;
  initialExploration?: string;
  cohortGroups?: CohortGroup[];
}

interface CohortInterestPostBody {
  accessNeeds?: string;
  availability?: CohortAvailability[];
  communicationConsent: boolean;
  company?: string;
  email: string;
  exploration?: string;
  name?: string;
  participation?: "in_person";
  planningToken?: string;
  groups?: CohortGroup[];
}

function endpointFor(source: CohortInterestFormProps["source"]): string {
  if (source === "map") {
    return "/api/cohort-interest/map";
  }
  return "/api/cohort-interest";
}

/**
 * Register interest immediately, then offer optional room-planning questions.
 */
export function CohortInterestForm({
  source = "landing",
  compact = false,
  initialExploration = "",
  cohortGroups,
}: CohortInterestFormProps) {
  const [planningExpanded, setPlanningExpanded] = useState(false);
  const [groups, setGroups] = useState<CohortGroup[]>(cohortGroups ?? []);
  const isCohortSignup = cohortGroups !== undefined;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [exploration, setExploration] = useState(
    initialExploration.trim().slice(0, 280),
  );
  const [accessNeeds, setAccessNeeds] = useState("");
  const [availability, setAvailability] = useState<CohortAvailability[]>([]);
  const [stage, setStage] = useState<IntakeStage>("registration");
  const [status, setStatus] = useState<SubmissionStatus>("idle");
  const [planningToken, setPlanningToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const receiptRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (stage !== "registration") {
      receiptRef.current?.focus();
    }
  }, [stage]);

  async function postInterest(body: CohortInterestPostBody) {
    const response = await fetch(endpointFor(source), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error("request_failed");
    }
    return (await response.json()) as { planningToken: string };
  }

  async function handleRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (isCohortSignup && groups.length === 0) {
      setError("Choose at least one cohort.");
      return;
    }
    setStatus("submitting");

    try {
      const receipt = await postInterest({
        email,
        communicationConsent,
        company,
        ...(isCohortSignup
          ? { groups, participation: "in_person" as const }
          : {}),
        ...(name.trim() ? { name } : {}),
      });
      setPlanningToken(receipt.planningToken);
      forgetCohortMembership();
      setStatus("idle");
      setStage("planning");
      if (AnalyticsService.getConsentState() === "granted") {
        AnalyticsService.trackConversion("cohort_interest_registered", 1, {
          source,
        });
      }
    } catch {
      setStatus("error");
      setError(
        "We couldn’t save your signup. Your answers are still here. Try again.",
      );
    }
  }

  async function handlePlanning(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (
      !exploration.trim() &&
      !accessNeeds.trim() &&
      availability.length === 0
    ) {
      setStatus("error");
      setError(
        "Add at least one planning detail, or leave this part for later.",
      );
      return;
    }

    setStatus("submitting");
    try {
      await postInterest({
        email,
        communicationConsent: true,
        planningToken,
        participation: "in_person",
        ...(isCohortSignup ? { groups } : {}),
        ...(name.trim() ? { name } : {}),
        ...(exploration.trim() ? { exploration } : {}),
        ...(accessNeeds.trim() ? { accessNeeds } : {}),
        ...(availability.length > 0 ? { availability } : {}),
      });
      setStatus("idle");
      setStage("planning-saved");
      if (AnalyticsService.getConsentState() === "granted") {
        AnalyticsService.trackConversion("cohort_planning_saved", 1, {
          source,
        });
      }
    } catch {
      setStatus("error");
      setError(
        "You’re signed up, but we couldn’t save these planning details. Your answers are still here. Try again.",
      );
    }
  }

  function toggleAvailability(value: CohortAvailability) {
    setAvailability((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  if (stage !== "registration") {
    return (
      <div className={compact ? "space-y-4" : "space-y-8"}>
        <div
          role="status"
          className={compact ? "py-2" : "border-y border-border py-6"}
          aria-live="polite"
        >
          <h3
            ref={receiptRef}
            tabIndex={-1}
            className="text-xl font-semibold text-foreground focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]"
          >
            You’re signed up.
          </h3>
          <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-foreground-secondary">
            We’ll send updates to {email}. Cohorts meet {WEEKLY_MEETING_TIME};
            participation will be confirmed separately.
          </p>
        </div>

        {stage === "planning-saved" ? (
          <div role="status" aria-live="polite">
            <h3 className="text-lg font-semibold text-foreground">
              Planning details saved.
            </h3>
            <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-foreground-secondary">
              Thanks. These details are saved with your interest while we plan.
              They do not reserve a place or confirm participation.
            </p>
          </div>
        ) : (
          <div>
            {compact ? (
              <Button
                type="button"
                variant="ghost"
                aria-expanded={planningExpanded}
                onClick={() => setPlanningExpanded(!planningExpanded)}
              >
                {planningExpanded
                  ? "Hide planning questions"
                  : "Add planning details (optional)"}
              </Button>
            ) : null}
            <form
              hidden={compact && !planningExpanded}
              onSubmit={(event) => void handlePlanning(event)}
            >
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  Share optional planning details.
                </h3>
                <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-foreground-secondary">
                  These answers are optional and private. They help us plan
                  groups and meeting times.
                </p>
              </div>

              <div className="mt-6 space-y-6">
                <Field.Root>
                  <Field.Label htmlFor="cohort-exploration">
                    What would you like to learn or build?
                  </Field.Label>
                  <Textarea
                    id="cohort-exploration"
                    name="exploration"
                    rows={3}
                    maxLength={280}
                    value={exploration}
                    onChange={(event) => setExploration(event.target.value)}
                    placeholder="You can be unsure or just getting started"
                    className="min-h-24 resize-y"
                  />
                  <Field.Description>
                    {exploration.length}/280
                  </Field.Description>
                </Field.Root>
                {initialExploration.trim() ? (
                  <p className="text-xs leading-relaxed text-foreground-secondary">
                    Brought from your Map search. Edit or remove it before
                    saving; Buffalo Projects will not store it unless you choose
                    Save planning details.
                  </p>
                ) : null}

                <fieldset>
                  <legend className="text-sm font-medium text-foreground">
                    {isCohortSignup
                      ? "When could you meet?"
                      : "Which weekday evenings usually work?"}
                  </legend>
                  <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
                    {isCohortSignup
                      ? `Choose any that may work. The first cohorts meet ${WEEKLY_MEETING_TIME}; this helps us plan groups on other days.`
                      : "Choose any that may work. It helps us plan groups on other evenings."}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(isCohortSignup
                      ? [
                          ...EVENING_OPTIONS,
                          {
                            value: "weekday_morning" as const,
                            label: "Weekday mornings",
                          },
                        ]
                      : EVENING_OPTIONS
                    ).map((option) => (
                      <Checkbox
                        key={option.value}
                        name="availability"
                        value={option.value}
                        checked={availability.includes(option.value)}
                        onCheckedChange={() => toggleAvailability(option.value)}
                        label={option.label}
                        className="rounded-input border border-border px-3 py-2.5 hover:bg-muted/30"
                      />
                    ))}
                  </div>
                </fieldset>

                <Field.Root>
                  <Field.Label htmlFor="cohort-access-needs">
                    Anything that would make it easier to attend?
                  </Field.Label>
                  <Textarea
                    id="cohort-access-needs"
                    name="accessNeeds"
                    rows={3}
                    maxLength={280}
                    value={accessNeeds}
                    onChange={(event) => setAccessNeeds(event.target.value)}
                    placeholder="Access needs, arrival questions, or anything else that would help us plan"
                    className="min-h-24 resize-y"
                  />
                  <Field.Description>
                    {accessNeeds.length}/280
                  </Field.Description>
                </Field.Root>

                {error ? (
                  <Alert role="alert" variant="destructive">
                    {error}
                  </Alert>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  className="min-h-11"
                  status={status === "submitting" ? "pending" : "idle"}
                >
                  <span>Save planning details</span>
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void handleRegistration(event)}>
      {isCohortSignup && !compact ? (
        <p className="mb-6 max-w-prose text-sm leading-relaxed text-foreground-secondary">
          {OPEN_COHORT_INTEREST.otherDays}
        </p>
      ) : null}
      {initialExploration.trim() ? (
        <div className="mb-6 space-y-2 border-y border-border py-5">
          <Field.Root>
            <Field.Label htmlFor="cohort-exploration">
              What would you like to learn or build?
            </Field.Label>
            <Textarea
              id="cohort-exploration"
              name="exploration"
              rows={3}
              maxLength={280}
              value={exploration}
              onChange={(event) => setExploration(event.target.value)}
              className="min-h-24 resize-y"
            />
            <Field.Description>{exploration.length}/280</Field.Description>
          </Field.Root>
          <p className="text-xs leading-relaxed text-foreground-secondary">
            Brought from your Map search. Edit or remove it. These words are not
            saved when you sign up; they are saved only if you later choose Save
            planning details.
          </p>
        </div>
      ) : null}

      {isCohortSignup && (
        <fieldset className={compact ? "mb-3" : "mb-6"}>
          <legend className="text-base font-semibold">
            I’m interested in
            <span className="ml-3 inline-block text-sm font-normal text-foreground-secondary">
              Choose one or both.
            </span>
          </legend>
          <div
            className={compact ? "mt-1 grid grid-cols-2 gap-2" : "mt-3 grid"}
          >
            {(
              [
                { id: "startup", label: "Startup people" },
                { id: "business", label: "Business leaders" },
              ] as const
            ).map((group) => (
              <Checkbox
                key={group.id}
                name="groups"
                value={group.id}
                checked={groups.includes(group.id)}
                onCheckedChange={(checked) =>
                  setGroups((current) =>
                    checked
                      ? [...current, group.id]
                      : current.filter((value) => value !== group.id),
                  )
                }
                label={group.label}
                className="min-h-12 items-center gap-3 py-2"
              />
            ))}
          </div>
        </fieldset>
      )}
      <div className={compact ? "grid gap-3" : "grid gap-4 sm:grid-cols-2"}>
        {!compact ? (
          <Field.Root>
            <Field.Label htmlFor="cohort-name">Name (optional)</Field.Label>
            <Input
              id="cohort-name"
              name="name"
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
            />
          </Field.Root>
        ) : null}
        <Field.Root>
          <Field.Label htmlFor="cohort-email">Email</Field.Label>
          <Input
            id="cohort-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </Field.Root>
      </div>

      <Checkbox
        name="communicationConsent"
        required
        checked={communicationConsent}
        onCheckedChange={setCommunicationConsent}
        label={
          isCohortSignup
            ? "Email me about these cohorts. Unsubscribe anytime."
            : "Email me about the planned working room. I can unsubscribe at any time."
        }
        className={
          compact
            ? "mt-3 text-sm text-foreground-secondary"
            : "mt-5 text-foreground-secondary"
        }
      />

      {!isCohortSignup && (
        <p className="mt-3 max-w-[58ch] text-xs leading-relaxed text-foreground-tertiary">
          Registering interest lets us send you updates. Meeting dates and
          participation will be confirmed separately.
        </p>
      )}

      <div className="sr-only" aria-hidden="true">
        <label htmlFor="cohort-company">Company</label>
        <input
          data-native-control="honeypot"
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
        <Alert role="alert" variant="destructive" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <div
        className={
          isCohortSignup
            ? "mt-5 flex flex-col items-start gap-3"
            : "mt-5 flex flex-col gap-3 sm:flex-row sm:items-center"
        }
      >
        <Button
          type="submit"
          size="lg"
          className={compact ? "min-h-11 w-full" : "min-h-11"}
          status={status === "submitting" ? "pending" : "idle"}
        >
          <span>Sign up</span>
        </Button>
        <p className="text-xs leading-relaxed text-foreground-tertiary">
          {compact
            ? "You’re signed up as soon as you submit."
            : "You’re signed up as soon as you submit. Unsubscribe anytime."}
        </p>
      </div>
    </form>
  );
}
