"use client";

/**
 * ApplicantStateBand — the cohort loop's applicant-facing state on the home.
 *
 * The cohort is the home. Before a room is formed, the honest state is the
 * builder's application rather than an invented member experience.
 * Most builders are un-cohorted, so the honest default here is an applicant state,
 * not a member room. This band renders the four pre-membership states; once a
 * builder is matched/active the home shows MemberRoomSection instead.
 *
 * States (mutually exclusive, derived from membership):
 *   - none      → a quiet invitation to find a cohort (what it is + a CTA)
 *   - applied   → "you're in line", their applied date, a read-only summary of
 *                 their match signals, and a calm "the room is forming" note
 *   - completed → a short alumni recap
 *   - withdrawn → a minimal neutral note
 *
 * Honest by design: no cohort has run yet, so copy is capability-toned, never
 * traction (no applicant counts, no fake activity). StatusGlyph encodes state in
 * shape; blue (text-success) is rationed to the live applied state only.
 */

import { ArrowUpRight } from "lucide-react";
import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import { StatusGlyph } from "@/components/ui-next";
import type { Membership } from "@/types/domain";

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// A read-only field in the applied summary. Only renders when the builder
// actually wrote the signal — no empty-labelled rows.
function SignalLine({ label, value }: { label: string; value?: string }) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-foreground-tertiary">
        {label}
      </dt>
      <dd className="text-[13.5px] leading-6 text-foreground-secondary">
        {trimmed}
      </dd>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Your cohort" className="flex flex-col gap-3">
      <p className="eyebrow">Your cohort · a second loop on your record</p>
      <div className="rounded-card border border-border bg-card p-5">
        {children}
      </div>
    </section>
  );
}

export function ApplicantStateBand({
  membership,
}: {
  /** Null = un-cohorted (the common path). Otherwise an applied/completed/withdrawn membership. */
  membership: Membership | null;
}) {
  // ── none — the quiet invitation ──
  if (!membership) {
    return (
      <Shell>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0">
            <StatusGlyph status="queued" size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-medium text-foreground">
              Find your cohort
            </h3>
            <p className="mt-1.5 max-w-[58ch] text-[13px] leading-6 text-foreground-secondary">
              A matched group of 4–6 builders, paired on what you’re stuck on
              and what you want to learn next, meeting on a rhythm with a weekly
              speaker who’s built the thing you’re building. The first Buffalo
              cohort is forming now.
            </p>
            <Link
              href="/join"
              className="focus-blue mt-4 inline-flex items-center gap-1.5 rounded-control text-[13px] font-medium text-foreground underline-offset-4 transition-colors hover:text-success hover:underline"
            >
              Apply for the next cohort
              <ArrowUpRight aria-hidden size={14} className="shrink-0" />
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  // ── completed — alumni recap ──
  if (membership.status === "completed") {
    return (
      <Shell>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0">
            <StatusGlyph status="done" size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-medium text-foreground">
              You finished a cohort
            </h3>
            <p className="mt-1.5 max-w-[58ch] text-[13px] leading-6 text-foreground-secondary">
              The room you built with stays part of your record. The work you
              shipped together keeps earning here.
            </p>
          </div>
        </div>
      </Shell>
    );
  }

  // ── withdrawn — minimal neutral note ──
  if (membership.status === "withdrawn") {
    return (
      <Shell>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0">
            <StatusGlyph status="idle" size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-medium text-foreground-secondary">
              You stepped away from a cohort
            </h3>
            <p className="mt-1.5 max-w-[58ch] text-[13px] leading-6 text-foreground-tertiary">
              When you’re ready to build with a group again, you can apply for
              the next one.
            </p>
            <Link
              href="/join"
              className="focus-blue mt-4 inline-flex items-center gap-1.5 rounded-control text-[13px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Apply again
              <ArrowUpRight aria-hidden size={14} className="shrink-0" />
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  // ── applied — in line, signals summary, the room is forming ──
  const { signals } = membership;
  return (
    <Shell>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">
          {/* Live state — the one rationed blue accent. */}
          <StatusGlyph status="live" size="md" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-medium text-foreground">
            You’re in line for the next cohort
          </h3>
          <p className="mt-1 text-[12.5px] text-foreground-tertiary">
            Applied {formatDate(membership.appliedAt)}
          </p>

          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <SignalLine label="Building" value={signals?.currentBuild} />
            <SignalLine label="Stuck on" value={signals?.stuckOn} />
            <SignalLine
              label="Want to learn next"
              value={signals?.wantToLearnNext}
            />
          </dl>

          <p className="mt-4 border-t border-border pt-4 text-[13px] leading-6 text-foreground-secondary">
            The room is forming. When you’re matched with 4–6 builders, your
            cohort and its weekly sessions show up right here.
          </p>
        </div>
      </div>
    </Shell>
  );
}
