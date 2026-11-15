"use client";

import type { CohortAvailability, CohortGroup } from "@buffalo/schema";
import { useState } from "react";

import { forgetCohortMembership } from "@/components/public/cohort/useCohortMembership";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_MEETING_TIME } from "@/incubator/weeklyNight";
import AnalyticsService from "@/services/analyticsService";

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

interface CohortDoorChoices {
  communicationConsent: true;
  source: "map_search" | "open_cohorts_landing";
  groups?: readonly CohortGroup[];
  participation?: "in_person";
  name?: string;
  exploration?: string;
  accessNeeds?: string;
  availability?: readonly CohortAvailability[];
}

/** What the email door carries to the link: the choices, never the address. */
export function cohortDoorPayload(input: {
  source: "landing" | "map";
  groups?: readonly CohortGroup[] | undefined;
  name: string;
  exploration: string;
  accessNeeds: string;
  availability: readonly CohortAvailability[];
}) {
  const payload: CohortDoorChoices = {
    communicationConsent: true,
    source: input.source === "map" ? "map_search" : "open_cohorts_landing",
  };
  if (input.groups) {
    payload.groups = input.groups;
    payload.participation = "in_person";
  }
  const name = input.name.trim();
  const exploration = input.exploration.trim();
  const accessNeeds = input.accessNeeds.trim();
  if (name) {
    payload.name = name;
  }
  if (exploration) {
    payload.exploration = exploration;
  }
  if (accessNeeds) {
    payload.accessNeeds = accessNeeds;
  }
  if (input.availability.length > 0) {
    payload.availability = input.availability;
  }
  return payload;
}

/**
 * Sign up for the open cohorts with one email. The choices come first (which
 * cohorts, an optional name, the consent tick); then the email door sends one
 * link. Opening it signs the person in and records them as confirmed, the
 * same state the old confirmation email reached. Nothing is stored before.
 * Optional planning answers ride along in the same link.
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
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [exploration, setExploration] = useState(
    initialExploration.trim().slice(0, 280),
  );
  const [accessNeeds, setAccessNeeds] = useState("");
  const [availability, setAvailability] = useState<CohortAvailability[]>([]);

  function toggleAvailability(value: CohortAvailability) {
    setAvailability((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  const ready = communicationConsent && (!isCohortSignup || groups.length > 0);
  const payload = cohortDoorPayload({
    source,
    groups: isCohortSignup ? groups : undefined,
    name,
    exploration,
    accessNeeds,
    availability,
  });

  return (
    <div>
      {isCohortSignup && !compact ? (
        <p className="mb-6 max-w-prose text-sm leading-relaxed text-foreground-secondary">
          {OPEN_COHORT_INTEREST.otherDays}
        </p>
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

      {!compact ? (
        <Field.Root className="max-w-sm">
          <Field.Label>Name (optional)</Field.Label>
          <Input
            name="name"
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />
        </Field.Root>
      ) : null}

      {initialExploration.trim() ? (
        <div className="mt-6 space-y-2">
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
            Brought from your Map search. Edit or remove it. It is saved with
            your signup only if you leave it here.
          </p>
        </div>
      ) : null}

      <div className={compact ? "mt-3" : "mt-5"}>
        <Button
          type="button"
          variant="ghost"
          className="-ms-4"
          aria-expanded={planningExpanded}
          aria-controls="cohort-planning"
          onClick={() => setPlanningExpanded(!planningExpanded)}
        >
          {planningExpanded
            ? "Hide planning questions"
            : "Add planning details (optional)"}
        </Button>
        <div
          id="cohort-planning"
          hidden={!planningExpanded}
          className="mt-4 space-y-6"
        >
          <p className="max-w-[56ch] text-sm leading-relaxed text-foreground-secondary">
            These answers are optional and private. They help us plan groups and
            meeting times.
          </p>
          {!initialExploration.trim() ? (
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
              <Field.Description>{exploration.length}/280</Field.Description>
            </Field.Root>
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
                  className="min-h-11 items-center"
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
            <Field.Description>{accessNeeds.length}/280</Field.Description>
          </Field.Root>
        </div>
      </div>

      <Checkbox
        name="communicationConsent"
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

      <div className={compact ? "mt-4" : "mt-5"}>
        {ready ? (
          <EmailDoorField
            actionLabel="Sign up with email"
            intent={{ kind: "cohortInterest", payload }}
            sentNote={`Open the link and you’re signed up for the cohorts. Cohorts meet ${WEEKLY_MEETING_TIME}; participation is confirmed separately.`}
            onSent={() => {
              forgetCohortMembership();
              if (AnalyticsService.getConsentState() === "granted") {
                AnalyticsService.trackConversion(
                  "cohort_interest_registered",
                  undefined,
                  { source },
                );
              }
            }}
          />
        ) : (
          <>
            <Button type="button" variant="secondary" size="lg" disabled>
              Sign up with email
            </Button>
            <p
              className="mt-2 text-xs leading-relaxed text-foreground-tertiary"
              role="status"
            >
              {isCohortSignup && groups.length === 0
                ? "Choose a cohort, then tick the box to continue."
                : "Tick the box to continue."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
