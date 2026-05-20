"use client";

import { Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";

import { VouchAlreadySubmittedState } from "./states/VouchAlreadySubmittedState";
import { VouchDoneState } from "./states/VouchDoneState";
import { VouchExpiredState } from "./states/VouchExpiredState";
import { VouchLoadingState } from "./states/VouchLoadingState";
import { Card, Shell } from "./VouchShell";

import { logger } from "@/utils/logger";

type Status =
  | "loading"
  | "ready"
  | "submitting"
  | "done"
  | "expired"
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

const CONTRIBUTION_MAX = 200;
const OUTCOME_MAX = 300;

export default function VouchPage() {
  const { token } = useParams<{ token: string }>();
  const headingId = useId();
  const relId = useId();
  const contribId = useId();
  const outcomeId = useId();
  const nameId = useId();
  const roleId = useId();
  const contribCounterId = useId();
  const outcomeCounterId = useId();

  const [status, setStatus] = useState<Status>("loading");
  const [builderName, setBuilderName] = useState("");
  const [builderAvatarUrl, setBuilderAvatarUrl] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string | null>(null);
  const [witnessNote, setWitnessNote] = useState<string | null>(null);
  const [publicPageUrl, setPublicPageUrl] = useState<string | null>(null);

  const [relationship, setRelationship] = useState("");
  const [contribution, setContribution] = useState("");
  const [outcome, setOutcome] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [authorRole, setAuthorRole] = useState("");
  const [fieldError, setFieldError] = useState("");

  // Fetch vouch info
  useEffect(() => {
    if (!token) {
      return;
    }
    const controller = new AbortController();

    void (async () => {
      try {
        const res = await fetch(`/api/vouch/${token}`, {
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          builderName?: string;
          builderAvatarUrl?: string | null;
          projectName?: string | null;
          witnessNote?: string | null;
          publicPageUrl?: string | null;
          reason?: "expired" | "already_submitted";
        };

        if (!res.ok) {
          if (data.reason === "already_submitted") {
            setBuilderName(data.builderName ?? "");
            setStatus("already_submitted");
            return;
          }
          setStatus("expired");
          return;
        }

        setBuilderName(data.builderName ?? "");
        setBuilderAvatarUrl(data.builderAvatarUrl ?? null);
        setProjectName(data.projectName ?? null);
        setWitnessNote(data.witnessNote ?? null);
        setPublicPageUrl(data.publicPageUrl ?? null);
        setStatus("ready");
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setStatus("expired");
        }
      }
    })();

    return () => controller.abort();
  }, [token]);

  const isComplete = useMemo(
    () =>
      relationship.trim() &&
      contribution.trim() &&
      outcome.trim() &&
      authorName.trim() &&
      authorRole.trim() &&
      contribution.length <= CONTRIBUTION_MAX &&
      outcome.length <= OUTCOME_MAX,
    [relationship, contribution, outcome, authorName, authorRole],
  );

  const handleSubmit = async () => {
    if (!isComplete) {
      setFieldError("Fill in every field before submitting.");
      return;
    }
    setFieldError("");
    setStatus("submitting");

    try {
      const res = await fetch(`/api/vouch/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: authorName.trim(),
          authorRole: authorRole.trim(),
          relationship: relationship.trim(),
          contribution: contribution.trim(),
          outcome: outcome.trim(),
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          reason?: "expired" | "already_submitted";
        };
        if (data.reason === "expired") {
          setStatus("expired");
          return;
        }
        if (data.reason === "already_submitted") {
          setStatus("already_submitted");
          return;
        }
        setFieldError(data.error ?? "Something went wrong. Try again.");
        setStatus("ready");
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        publicPageUrl?: string | null;
      };
      setPublicPageUrl(data.publicPageUrl ?? publicPageUrl);
      setStatus("done");
    } catch (err) {
      logger.error("Failed to submit vouch:", err);
      setFieldError("Network error. Try again.");
      setStatus("ready");
    }
  };

  // Ambient blue glow shared by all states (except expired).
  const ambientGlow = (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/3 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary-subtle opacity-35 blur-3xl"
    />
  );

  if (status === "loading") {
    return <VouchLoadingState glow={ambientGlow} />;
  }

  if (status === "expired") {
    return <VouchExpiredState />;
  }

  if (status === "already_submitted") {
    return <VouchAlreadySubmittedState />;
  }

  if (status === "done") {
    return (
      <VouchDoneState
        glow={ambientGlow}
        builderName={builderName}
        projectName={projectName}
        publicPageUrl={publicPageUrl}
      />
    );
  }

  // ── Ready / submitting — the form ───────────────────────────────────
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
            className="h-[72px] w-[72px] rounded-full border border-glass-border object-cover"
          />
        ) : (
          <div
            className="flex h-[72px] w-[72px] items-center justify-center rounded-full border border-glass-border bg-glass-fill-elevated font-sans text-[24px] font-semibold text-foreground-secondary"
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
            : "vouched by you on Buffalo Projects"}
        </p>
      </div>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
          aria-labelledby={headingId}
        >
          {/* Block 1 — Instruction */}
          <h1
            id={headingId}
            className="font-sans text-[18px] font-semibold text-foreground"
          >
            What did they actually do?
          </h1>
          <p className="mt-1.5 mb-6 text-[13px] leading-relaxed text-foreground-secondary">
            {projectName ? (
              `This vouch will be attached to ${projectName}.`
            ) : (
              <>
                One real vouch is worth more than ten recommendations from
                people who didn&apos;t watch you build.
              </>
            )}
          </p>

          {witnessNote && (
            <div className="mb-6 rounded-2xl border border-primary/15 bg-primary/5 p-4">
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                Requested project claim
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-foreground">
                {witnessNote}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-foreground-secondary">
                Answer based only on what you directly observed.
              </p>
            </div>
          )}

          {/* Block 2 — Relationship */}
          <div className="mb-5">
            <label
              htmlFor={relId}
              className="mb-1.5 block font-sans text-[13px] font-medium text-foreground-secondary"
            >
              How do you know them
            </label>
            <select
              id={relId}
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              required
              className="vouch-input h-10 w-full appearance-none rounded-xl px-3.5 font-sans text-[14px] text-foreground"
            >
              <option value="" disabled>
                — select one —
              </option>
              {RELATIONSHIPS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Block 3 — Contribution */}
          <div className="mb-5">
            <label
              htmlFor={contribId}
              className="mb-1.5 block font-sans text-[13px] font-medium text-foreground-secondary"
            >
              What did they contribute or build?
            </label>
            <textarea
              id={contribId}
              value={contribution}
              onChange={(e) => {
                const v = e.target.value;
                if (v.length <= CONTRIBUTION_MAX) {
                  setContribution(v);
                } else {
                  setContribution(v.slice(0, CONTRIBUTION_MAX));
                }
              }}
              placeholder="Describe the work you actually saw — a project, a decision, a thing they shipped or figured out."
              rows={4}
              required
              aria-describedby={contribCounterId}
              className="vouch-input min-h-[80px] w-full resize-y rounded-xl px-3.5 py-2.5 text-[14px] leading-relaxed text-foreground"
              style={{ maxHeight: 200 }}
            />
            <p
              id={contribCounterId}
              aria-live="polite"
              aria-atomic="true"
              className={`mt-1 text-right text-[12px] ${
                contributionDanger
                  ? "text-destructive"
                  : contributionWarn
                    ? "text-warning"
                    : "text-foreground-tertiary"
              }`}
            >
              {contribution.length} / {CONTRIBUTION_MAX}
            </p>
          </div>

          {/* Block 4 — Outcome */}
          <div className="mb-5">
            <label
              htmlFor={outcomeId}
              className="mb-1.5 block font-sans text-[13px] font-medium text-foreground-secondary"
            >
              Why did it matter?
            </label>
            <textarea
              id={outcomeId}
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
                  : "What changed because of their work? What would have been different without them?"
              }
              rows={5}
              required
              aria-describedby={outcomeCounterId}
              className="vouch-input min-h-[80px] w-full resize-y rounded-xl px-3.5 py-2.5 text-[14px] leading-relaxed text-foreground"
              style={{ maxHeight: 240 }}
            />
            <p
              id={outcomeCounterId}
              aria-live="polite"
              aria-atomic="true"
              className={`mt-1 text-right text-[12px] ${
                outcomeDanger
                  ? "text-destructive"
                  : outcomeWarn
                    ? "text-warning"
                    : "text-foreground-tertiary"
              }`}
            >
              {outcome.length} / {OUTCOME_MAX}
            </p>
          </div>

          {/* Block 5 — Identity */}
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={nameId}
                className="mb-1.5 block font-sans text-[13px] font-medium text-foreground-secondary"
              >
                Your name
              </label>
              <input
                id={nameId}
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Alex Rivera"
                required
                className="vouch-input h-10 w-full rounded-xl px-3.5 text-[14px] text-foreground"
              />
            </div>
            <div>
              <label
                htmlFor={roleId}
                className="mb-1.5 block font-sans text-[13px] font-medium text-foreground-secondary"
              >
                Your role or relationship
              </label>
              <input
                id={roleId}
                type="text"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Mentor at UB"
                required
                className="vouch-input h-10 w-full rounded-xl px-3.5 text-[14px] text-foreground"
              />
            </div>
          </div>

          {fieldError && (
            <p role="alert" className="mb-3 text-[13px] text-destructive">
              {fieldError}
            </p>
          )}

          {/* Block 6 — Submit */}
          <button
            type="submit"
            aria-disabled={!isComplete || status === "submitting"}
            disabled={status === "submitting"}
            className="vouch-submit flex h-10 w-full items-center justify-center rounded-xl bg-foreground px-4 font-sans text-[14px] font-medium text-background shadow-lg shadow-primary/10 transition-[background-color,box-shadow,opacity,transform]"
            style={{
              opacity: !isComplete || status === "submitting" ? 0.5 : 1,
            }}
          >
            {status === "submitting" ? (
              <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
            ) : (
              "Submit vouch"
            )}
          </button>
        </form>
      </Card>

      <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
        Buffalo Projects · Vouches are visible on their project-backed profile
      </p>
    </Shell>
  );
}

