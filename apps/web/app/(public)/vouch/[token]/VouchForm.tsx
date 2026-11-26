"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { z } from "zod";

import { VouchDoneState } from "./states/VouchDoneState";
import { VouchLoadingState } from "./states/VouchLoadingState";
import { Card, MessageState, Shell } from "./VouchShell";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

type Status =
  | "loading"
  | "ready"
  | "submitting"
  | "done"
  | "expired"
  | "unavailable"
  | "already_submitted";

const RELATIONSHIPS = [
  "Classmate",
  "Instructor / Professor",
  "Mentor",
  "Teammate",
  "Client",
  "Employer / Manager",
  "Collaborator on a project",
  "Pod member",
  "Other",
];

const RELATIONSHIP_ITEMS = RELATIONSHIPS.map((relationship) => ({
  value: relationship,
  label: relationship,
}));

const CONTRIBUTION_MAX = 200;
const OUTCOME_MAX = 300;

const vouchInfoSchema = z.object({
  builderName: z.string().optional(),
  builderAvatarUrl: z.string().nullable().optional(),
  projectName: z.string().nullable().optional(),
  witnessNote: z.string().nullable().optional(),
  publicPageUrl: z.string().nullable().optional(),
  reason: z.enum(["expired", "already_submitted"]).optional(),
});
const vouchSubmitSchema = z.object({
  error: z.string().optional(),
  // Other reasons (self_vouch, invalid_submission, ...) show their message.
  reason: z.string().optional(),
  publicPageUrl: z.string().nullable().optional(),
  takeBackPath: z.string().nullable().optional(),
});

export function VouchForm({ token }: { token: string }) {
  const headingId = useId();
  const relId = useId();
  const contribCounterId = useId();
  const outcomeCounterId = useId();

  const [status, setStatus] = useState<Status>("loading");
  const [retry, setRetry] = useState(0);
  const [builderName, setBuilderName] = useState("");
  const [builderAvatarUrl, setBuilderAvatarUrl] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string | null>(null);
  const [witnessNote, setWitnessNote] = useState<string | null>(null);
  const [publicPageUrl, setPublicPageUrl] = useState<string | null>(null);
  const [takeBackPath, setTakeBackPath] = useState<string | null>(null);

  const [relationship, setRelationship] = useState("");
  const [contribution, setContribution] = useState("");
  const [outcome, setOutcome] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [authorRole, setAuthorRole] = useState("");
  const [fieldError, setFieldError] = useState("");

  useEffect(() => {
    if (!token) {
      return;
    }
    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 8_000);

    void (async () => {
      try {
        const res = await fetch(`/api/vouch/${token}`, {
          signal: controller.signal,
        });
        const data = vouchInfoSchema.parse(await res.json());

        if (!res.ok) {
          if (data.reason === "already_submitted") {
            setBuilderName(data.builderName ?? "");
            setStatus("already_submitted");
            return;
          }
          setStatus(data.reason === "expired" ? "expired" : "unavailable");
          return;
        }

        setBuilderName(data.builderName ?? "");
        setBuilderAvatarUrl(data.builderAvatarUrl ?? null);
        setProjectName(data.projectName ?? null);
        setWitnessNote(data.witnessNote ?? null);
        setPublicPageUrl(data.publicPageUrl ?? null);
        setStatus("ready");
      } catch (err) {
        if (!(err instanceof Error) || err.name !== "AbortError" || timedOut) {
          setStatus("unavailable");
        }
      } finally {
        window.clearTimeout(timeoutId);
      }
    })();

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [token, retry]);

  // Three things make a vouch: who you are, how you know them, what you saw.
  // Role and outcome strengthen it but never block a favor-doer's submit.
  const isComplete = useMemo(
    () =>
      relationship.trim() &&
      contribution.trim() &&
      authorName.trim() &&
      contribution.length <= CONTRIBUTION_MAX &&
      outcome.length <= OUTCOME_MAX,
    [relationship, contribution, outcome, authorName],
  );

  const handleSubmit = async () => {
    if (!isComplete) {
      setFieldError(
        "Add your name, how you know them, and what you saw them do.",
      );
      return;
    }
    setFieldError("");
    setStatus("submitting");

    try {
      const headers = new Headers({ "Content-Type": "application/json" });
      // Anonymous vouching is the norm; a signed-in session is sent only so
      // the server can refuse a Builder vouching for themselves.
      const idToken = await getIdToken().catch(() => null);
      if (idToken) {
        headers.set("Authorization", `Bearer ${idToken}`);
      }
      const res = await fetch(`/api/vouch/${token}`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          authorName: authorName.trim(),
          authorRole: authorRole.trim(),
          relationship: relationship.trim(),
          contribution: contribution.trim(),
          outcome: outcome.trim(),
        }),
      });

      if (!res.ok) {
        const data = vouchSubmitSchema.parse(await res.json());
        if (data.reason === "expired") {
          setStatus("expired");
          return;
        }
        if (data.reason === "already_submitted") {
          setStatus("already_submitted");
          return;
        }
        setFieldError(data.error ?? "Couldn’t submit the vouch. Try again.");
        setStatus("ready");
        return;
      }

      const data = vouchSubmitSchema.parse(await res.json());
      setPublicPageUrl(data.publicPageUrl ?? publicPageUrl);
      setTakeBackPath(data.takeBackPath ?? null);
      setStatus("done");
    } catch (err) {
      logger.error("Failed to submit vouch:", err);
      setFieldError("Network error. Try again.");
      setStatus("ready");
    }
  };

  const ambientGlow = (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-muted/45"
    />
  );

  if (status === "loading") {
    return <VouchLoadingState glow={ambientGlow} />;
  }

  if (status === "expired") {
    return (
      <MessageState
        title="This link has expired."
        action={
          <ButtonLink
            href="mailto:?subject=Your%20vouch%20link%20expired&body=Hey%2C%20the%20vouch%20link%20you%20sent%20me%20expired.%20Could%20you%20send%20a%20new%20one%3F"
            variant="secondary"
          >
            Tell them it expired
          </ButtonLink>
        }
      >
        Vouch links are single-use. If you&rsquo;re trying to vouch for someone,
        ask them to send you a fresh link.
      </MessageState>
    );
  }

  if (status === "unavailable") {
    return (
      <MessageState
        title="We couldn’t load this vouch."
        action={
          <Button
            variant="secondary"
            onClick={() => {
              setStatus("loading");
              setRetry((value) => value + 1);
            }}
          >
            Try again
          </Button>
        }
      >
        Something went wrong while checking the link. Please try again.
      </MessageState>
    );
  }

  if (status === "already_submitted") {
    return (
      <MessageState title="You already vouched for them.">
        We only accept one vouch per link. If you want to say more, reach out
        directly.
      </MessageState>
    );
  }

  if (status === "done") {
    return (
      <VouchDoneState
        glow={ambientGlow}
        builderName={builderName}
        projectName={projectName}
        publicPageUrl={publicPageUrl}
        takeBackPath={takeBackPath}
      />
    );
  }

  const contributionWarn = contribution.length >= 160;
  const contributionDanger = contribution.length >= CONTRIBUTION_MAX;
  const outcomeWarn = outcome.length >= 240;
  const outcomeDanger = outcome.length >= OUTCOME_MAX;

  return (
    <Shell glow={ambientGlow}>
      {/* Above-card builder block */}
      <div className="mb-6 flex flex-col items-center">
        {builderAvatarUrl ? (
          <img
            src={builderAvatarUrl}
            alt=""
            width={72}
            height={72}
            className="size-[72px] rounded-full border border-border object-cover"
          />
        ) : (
          <div
            className="flex size-18 items-center justify-center rounded-full border border-border bg-muted font-sans text-[24px] font-semibold text-foreground-secondary"
            aria-hidden
          >
            {builderName.charAt(0).toUpperCase() || "·"}
          </div>
        )}
        <p className="mt-2 font-sans text-[18px] font-semibold text-foreground">
          {builderName || "Buffalo Builder"}
        </p>
        <p className="mt-1 font-sans text-[13px] font-medium text-foreground-secondary">
          {projectName
            ? `vouching for ${projectName}`
            : "vouching for them on Buffalo Projects"}
        </p>
      </div>

      <Card>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
          aria-labelledby={headingId}
        >
          <div className="flex flex-col gap-1.5">
            <h1
              id={headingId}
              className="font-sans text-[18px] font-semibold text-foreground"
            >
              What did they actually do?
            </h1>
            <p className="text-[13px] leading-relaxed text-foreground-secondary">
              {projectName ? (
                `This vouch will be attached to ${projectName}.`
              ) : (
                <>Describe what you saw them build; specific evidence helps.</>
              )}
            </p>
          </div>

          {witnessNote && (
            <div className="flex flex-col gap-2 border-l border-border pl-4">
              <p className="eyebrow-strong text-foreground-tertiary">
                Builder&apos;s note
              </p>
              <p className="text-[14px] leading-relaxed text-foreground">
                {witnessNote}
              </p>
              <p className="text-[12px] leading-relaxed text-foreground-secondary">
                Answer based only on what you directly observed.
              </p>
            </div>
          )}

          <Field.Root>
            <Field.Label nativeLabel={false}>How do you know them</Field.Label>
            <Select.Root
              id={relId}
              value={relationship}
              items={RELATIONSHIP_ITEMS}
              onValueChange={(value) => setRelationship(value ?? "")}
              required
            >
              <Select.Trigger>
                <Select.Value>
                  {(selectedValue: string | null) =>
                    selectedValue || "Select one"
                  }
                </Select.Value>
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    {RELATIONSHIPS.map((entry) => (
                      <Select.Item key={entry} value={entry}>
                        {entry}
                      </Select.Item>
                    ))}
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Field.Root>

          <Field.Root className="flex flex-col gap-1">
            <Field.Label>What did they contribute or build?</Field.Label>
            <Textarea
              value={contribution}
              onChange={(e) => {
                const v = e.target.value;
                if (v.length <= CONTRIBUTION_MAX) {
                  setContribution(v);
                } else {
                  setContribution(v.slice(0, CONTRIBUTION_MAX));
                }
              }}
              placeholder="Describe the work you actually saw: a project, decision, thing they shipped, or problem they solved."
              rows={4}
              required
              aria-describedby={contribCounterId}
              className="min-h-[80px] resize-y text-[14px] leading-relaxed"
              style={{ maxHeight: 200 }}
            />
            <p
              id={contribCounterId}
              aria-live="polite"
              aria-atomic="true"
              className={cn(
                "text-right text-[12px]",
                contributionDanger
                  ? "text-destructive"
                  : contributionWarn
                    ? "text-warning"
                    : "text-foreground-tertiary",
              )}
            >
              {contribution.length} / {CONTRIBUTION_MAX}
            </p>
          </Field.Root>

          <Field.Root className="flex flex-col gap-1">
            <Field.Label>Why did it matter? (optional)</Field.Label>
            <Textarea
              value={outcome}
              onChange={(e) => {
                const v = e.target.value;
                if (v.length <= OUTCOME_MAX) {
                  setOutcome(v);
                } else {
                  setOutcome(v.slice(0, OUTCOME_MAX));
                }
              }}
              placeholder={
                witnessNote
                  ? "What changed because of the work named above?"
                  : "What changed because of their work?"
              }
              rows={5}
              aria-describedby={outcomeCounterId}
              className="min-h-[80px] resize-y text-[14px] leading-relaxed"
              style={{ maxHeight: 240 }}
            />
            <p
              id={outcomeCounterId}
              aria-live="polite"
              aria-atomic="true"
              className={cn(
                "text-right text-[12px]",
                outcomeDanger
                  ? "text-destructive"
                  : outcomeWarn
                    ? "text-warning"
                    : "text-foreground-tertiary",
              )}
            >
              {outcome.length} / {OUTCOME_MAX}
            </p>
          </Field.Root>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field.Root>
              <Field.Label>Your name</Field.Label>
              <Input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Alex Rivera"
                required
                className="h-10 text-[14px]"
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Your role (optional)</Field.Label>
              <Input
                type="text"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Mentor at UB"
                className="h-10 text-[14px]"
              />
            </Field.Root>
          </div>

          {fieldError && (
            <p role="alert" className="text-[13px] text-destructive">
              {fieldError}
            </p>
          )}

          <Button
            type="submit"
            aria-disabled={!isComplete || status === "submitting"}
            disabled={status === "submitting"}
            status={status === "submitting" ? "pending" : undefined}
            className={!isComplete ? "w-full opacity-50" : "w-full"}
            size="lg"
          >
            Submit vouch
          </Button>
        </form>
      </Card>

      <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
        Buffalo Projects · Your name and words show on their page, marked not
        confirmed. You can take them back after.
      </p>
    </Shell>
  );
}
