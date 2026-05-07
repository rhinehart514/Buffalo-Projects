"use client";

import { CheckCircle2, Link2Off, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui-next";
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
      className="pointer-events-none absolute left-1/2 top-1/3 h-[500px] w-[500px] -translate-x-1/2 rounded-full"
      style={{
        background:
          "radial-gradient(circle, rgba(59,130,246,0.09) 0%, transparent 70%)",
        opacity: 0.35,
      }}
    />
  );

  // ── Loading skeleton ────────────────────────────────────────────────
  if (status === "loading") {
    return (
      <Shell glow={ambientGlow}>
        <div className="mb-6 flex flex-col items-center">
          <div className="h-[72px] w-[72px] animate-pulse rounded-full bg-[rgba(255,255,255,0.04)]" />
          <div className="mt-3 h-4 w-32 animate-pulse rounded-full bg-[rgba(255,255,255,0.04)]" />
        </div>
        <Card>
          <div className="space-y-5">
            <div className="h-5 w-2/3 animate-pulse rounded bg-[rgba(255,255,255,0.04)]" />
            <div className="h-3 w-full animate-pulse rounded bg-[rgba(255,255,255,0.03)]" />
            <div className="h-24 animate-pulse rounded-xl bg-[rgba(255,255,255,0.03)]" />
            <div className="h-24 animate-pulse rounded-xl bg-[rgba(255,255,255,0.03)]" />
            <div className="h-10 animate-pulse rounded-xl bg-[rgba(255,255,255,0.04)]" />
          </div>
        </Card>
      </Shell>
    );
  }

  // ── Expired ─────────────────────────────────────────────────────────
  if (status === "expired") {
    return (
      <Shell>
        <Card>
          <div className="flex flex-col items-center text-center">
            <Link2Off
              size={24}
              strokeWidth={1.5}
              className="text-[#5C6078]"
              aria-hidden
            />
            <h1 className="mt-4 font-sans text-[18px] font-semibold text-[#EAEDF3]">
              This link has expired.
            </h1>
            <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-[#8B8FA5]">
              Vouch links are single-use. If you&rsquo;re trying to vouch for
              someone, ask them to send you a fresh link.
            </p>
            <a
              href="mailto:?subject=Your%20vouch%20link%20expired&body=Hey%20%E2%80%94%20the%20vouch%20link%20you%20sent%20me%20expired.%20Could%20you%20send%20a%20new%20one%3F"
              className="mt-6 inline-flex h-10 items-center justify-center rounded-xl border border-[rgba(255,255,255,0.04)] px-4 text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
            >
              Tell them it expired
            </a>
          </div>
        </Card>
      </Shell>
    );
  }

  // ── Already submitted ──────────────────────────────────────────────
  if (status === "already_submitted") {
    return (
      <Shell>
        <Card>
          <div className="flex flex-col items-center text-center">
            <Link2Off
              size={24}
              strokeWidth={1.5}
              className="text-[#5C6078]"
              aria-hidden
            />
            <h1 className="mt-4 font-sans text-[18px] font-semibold text-[#EAEDF3]">
              You already vouched for them.
            </h1>
            <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-[#8B8FA5]">
              We only accept one vouch per link. If you want to say more, reach
              out directly.
            </p>
          </div>
        </Card>
      </Shell>
    );
  }

  // ── Done — success + conversion CTA ─────────────────────────────────
  if (status === "done") {
    return (
      <Shell glow={ambientGlow}>
        <div
          role="status"
          aria-live="assertive"
          className="animate-vouch-success"
        >
          <Card>
            <div className="flex flex-col">
              <CheckCircle2
                size={24}
                strokeWidth={1.5}
                className="text-[#5CB85C]"
                aria-hidden
              />
              <h1 className="mt-4 font-sans text-[22px] font-bold text-[#EAEDF3]">
                Your vouch is on their page.
              </h1>
              <p className="mt-2 text-[14px] leading-relaxed text-[#8B8FA5]">
                {builderName
                  ? `${builderName} will see it the next time they open Buffalo Projects.`
                  : "They will see it the next time they open Buffalo Projects."}
              </p>
              {publicPageUrl && (
                <Button asChild block size="md" className="mt-5">
                  <Link href={publicPageUrl}>
                    View {projectName ? "the project page" : "their page"}
                  </Link>
                </Button>
              )}

              <div
                className="my-6 h-px w-full"
                style={{ background: "rgba(255,255,255,0.063)" }}
              />

              {/* Conversion block — only path to convert voucher → user. */}
              <div
                className="rounded-2xl p-5"
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(59,130,246,0.094)",
                  boxShadow:
                    "0 8px 40px rgba(59,130,246,0.05), inset 0 1px 0 rgba(59,130,246,0.06)",
                }}
              >
                <p
                  className="font-sans text-[11px] font-bold uppercase"
                  style={{
                    letterSpacing: "1px",
                    color: "rgba(59,130,246,0.7)",
                  }}
                >
                  Get seen for what you build
                </p>
                <h2 className="mt-2 font-sans text-[16px] font-semibold text-[#EAEDF3]">
                  Build your own page. Make the work visible.
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#8B8FA5]">
                  Log your work, collect vouches, and send a page people can
                  inspect.
                </p>
                <Button asChild block size="md" className="mt-4">
                  <Link href="/signup">Start building</Link>
                </Button>
                <p className="mt-3 text-center text-[12px] text-[#5C6078]">
                  Free. No credit card.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <p className="mt-4 text-center text-[12px] text-[#5C6078]">
          Buffalo Projects · Vouches are visible on their project page
        </p>
      </Shell>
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
            className="h-[72px] w-[72px] rounded-full object-cover"
            style={{ border: "1px solid rgba(255,255,255,0.063)" }}
          />
        ) : (
          <div
            className="flex h-[72px] w-[72px] items-center justify-center rounded-full font-sans text-[24px] font-semibold text-[#8B8FA5]"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.063)",
            }}
            aria-hidden
          >
            {builderName.charAt(0).toUpperCase() || "·"}
          </div>
        )}
        <p className="mt-2 font-sans text-[18px] font-semibold text-[#EAEDF3]">
          {builderName || "Buffalo Builder"}
        </p>
        <p className="mt-1 font-sans text-[13px] font-medium text-[#8B8FA5]">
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
            className="font-sans text-[18px] font-semibold text-[#EAEDF3]"
          >
            What did they actually do?
          </h1>
          <p className="mt-1.5 mb-6 text-[13px] leading-relaxed text-[#8B8FA5]">
            {projectName ? (
              `This vouch will be attached to ${projectName}.`
            ) : (
              <>
                One real vouch is worth more than ten recommendations from
                people who didn&apos;t watch you build.
              </>
            )}
          </p>

          {/* Block 2 — Relationship */}
          <div className="mb-5">
            <label
              htmlFor={relId}
              className="mb-1.5 block font-sans text-[13px] font-medium text-[#8B8FA5]"
            >
              How do you know them
            </label>
            <select
              id={relId}
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              required
              className="vouch-input h-10 w-full appearance-none rounded-xl px-3.5 font-sans text-[14px] text-[#EAEDF3]"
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
              className="mb-1.5 block font-sans text-[13px] font-medium text-[#8B8FA5]"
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
              className="vouch-input min-h-[80px] w-full resize-y rounded-xl px-3.5 py-2.5 text-[14px] leading-relaxed text-[#EAEDF3]"
              style={{ maxHeight: 200 }}
            />
            <p
              id={contribCounterId}
              aria-live="polite"
              aria-atomic="true"
              className="mt-1 text-right text-[12px]"
              style={{
                color: contributionDanger
                  ? "#E85D5D"
                  : contributionWarn
                    ? "#F59E0B"
                    : "#5C6078",
              }}
            >
              {contribution.length} / {CONTRIBUTION_MAX}
            </p>
          </div>

          {/* Block 4 — Outcome */}
          <div className="mb-5">
            <label
              htmlFor={outcomeId}
              className="mb-1.5 block font-sans text-[13px] font-medium text-[#8B8FA5]"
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
              placeholder="What changed because of their work? What would have been different without them?"
              rows={5}
              required
              aria-describedby={outcomeCounterId}
              className="vouch-input min-h-[80px] w-full resize-y rounded-xl px-3.5 py-2.5 text-[14px] leading-relaxed text-[#EAEDF3]"
              style={{ maxHeight: 240 }}
            />
            <p
              id={outcomeCounterId}
              aria-live="polite"
              aria-atomic="true"
              className="mt-1 text-right text-[12px]"
              style={{
                color: outcomeDanger
                  ? "#E85D5D"
                  : outcomeWarn
                    ? "#F59E0B"
                    : "#5C6078",
              }}
            >
              {outcome.length} / {OUTCOME_MAX}
            </p>
          </div>

          {/* Block 5 — Identity */}
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={nameId}
                className="mb-1.5 block font-sans text-[13px] font-medium text-[#8B8FA5]"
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
                className="vouch-input h-10 w-full rounded-xl px-3.5 text-[14px] text-[#EAEDF3]"
              />
            </div>
            <div>
              <label
                htmlFor={roleId}
                className="mb-1.5 block font-sans text-[13px] font-medium text-[#8B8FA5]"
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
                className="vouch-input h-10 w-full rounded-xl px-3.5 text-[14px] text-[#EAEDF3]"
              />
            </div>
          </div>

          {fieldError && (
            <p
              role="alert"
              className="mb-3 text-[13px]"
              style={{ color: "#E85D5D" }}
            >
              {fieldError}
            </p>
          )}

          {/* Block 6 — Submit */}
          <button
            type="submit"
            aria-disabled={!isComplete || status === "submitting"}
            disabled={status === "submitting"}
            className="vouch-submit flex h-10 w-full items-center justify-center rounded-xl px-4 font-sans text-[14px] font-medium transition-all"
            style={{
              background: "#EAEDF3",
              color: "#0A0D14",
              boxShadow: "0 2px 12px rgba(59,130,246,0.08)",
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

      <p className="mt-4 text-center text-[12px] text-[#5C6078]">
        Buffalo Projects · Vouches are visible on their project page
      </p>
    </Shell>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Layout primitives — local to this page so we can match the spec's
// FocusShell exactly without touching shared components.
// ─────────────────────────────────────────────────────────────────────

function Shell({ children, glow }: { children: ReactNode; glow?: ReactNode }) {
  return (
    <div className="relative -mt-14 flex min-h-screen items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      {glow}
      <div className="relative z-10 w-full max-w-[440px]">{children}</div>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div
      className="rounded-[20px] p-8"
      style={{
        background: "rgba(255,255,255,0.024)",
        border: "1px solid rgba(255,255,255,0.063)",
        backdropFilter: "blur(56px)",
        WebkitBackdropFilter: "blur(56px)",
        boxShadow:
          "0 8px 40px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      {children}
    </div>
  );
}
