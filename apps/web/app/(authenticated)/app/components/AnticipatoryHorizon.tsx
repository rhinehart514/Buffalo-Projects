"use client";

/**
 * AnticipatoryHorizon — the forward-pointing layer of the workspace home.
 *
 * The studio doesn't only show where the work IS; it anticipates what the work
 * UNLOCKS. Two honest, real-state-bound parts:
 *
 *  1. Opportunities — the routing payoff. Real qualifying matches when unlocked;
 *     when not, an honest teaser that states the REAL threshold (never a fabricated
 *     match — DESIGN.md: no fake activity, no invented opportunity).
 *  2. The horizon — the next capabilities (sources → matching → witnessed → cohort),
 *     progressive and tied to the builder's actual state. Pending steps lead (the
 *     anticipation); cleared ones settle to a quiet done-glyph. Future features get
 *     an honest "coming" affordance, never faked.
 *
 * Static (no motion — this is a glanceable forward map). StatusGlyph encodes each
 * step's state in shape, not just color.
 */

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { MatchCard, type Match, StatusGlyph } from "@/components/ui-next";
import { cn } from "@/lib/utils";

interface HorizonStep {
  key: string;
  done: boolean;
  label: string;
  detail: string;
  href?: string;
}

interface AnticipatoryHorizonProps {
  matches: Match[];
  routingUnlocked: boolean;
  routingReason: string;
  githubConnected: boolean;
  agentConnected: boolean;
  hasVouch: boolean;
  /** Past/shipped projects (stage launching/scaling) — the durable resume value. */
  completedCount: number;
  builderHandle: string | null;
  /** Code fills from GitHub/agent; operators fill from logged wins + a store. */
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  hasSiteUrl?: boolean;
}

export function AnticipatoryHorizon({
  matches,
  routingUnlocked,
  routingReason,
  githubConnected,
  agentConnected,
  hasVouch,
  completedCount,
  builderHandle,
  evidenceTrack,
  hasSiteUrl,
}: AnticipatoryHorizonProps) {
  const isCode = !evidenceTrack || evidenceTrack === "code";
  const sourceConnected = isCode
    ? githubConnected || agentConnected
    : Boolean(hasSiteUrl);
  const showOpps = routingUnlocked && matches.length > 0;

  const steps: HorizonStep[] = [
    {
      key: "sources",
      done: sourceConnected,
      label: sourceConnected
        ? "Your record fills itself"
        : "Let your record fill itself",
      detail: isCode
        ? sourceConnected
          ? "Commits, releases, and AI-tool writes land as work."
          : "Connect GitHub, the CLI, or your AI co-pilot."
        : sourceConnected
          ? "Logged wins and your storefront keep the record current."
          : "Log a win or add your store — your record fills from real work.",
      href: isCode ? "/app/settings#sources" : "/app/projects/new",
    },
    {
      key: "matching",
      done: routingUnlocked,
      label: routingUnlocked
        ? "Matched to Buffalo opportunities"
        : "Routing to Buffalo opportunities",
      detail: routingUnlocked
        ? "Your work surfaces qualifying matches above."
        : routingReason ||
          "Keep shipping — matching turns on as your record grows.",
    },
    {
      key: "witnessed",
      done: hasVouch,
      label: hasVouch ? "Your work is witnessed" : "Get your work witnessed",
      detail: hasVouch
        ? "Someone who saw the work vouched for it — provenance, on the record."
        : "Ask someone who saw it to vouch — provenance, not a like.",
    },
    // The cohort step is gone from the horizon: the cohort is now a live,
    // first-class loop on the home (ApplicantStateBand / MemberRoomSection),
    // not a greyed-out "coming" affordance here.
  ];

  return (
    <section aria-label="On the horizon" className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">On the horizon</p>
          <p className="mt-1 text-[13px] leading-5 text-foreground-secondary">
            What your work unlocks next
            {completedCount > 0
              ? ` — ${completedCount} shipped ${
                  completedCount === 1 ? "project keeps" : "projects keep"
                } earning matches and export as proof`
              : ""}
            .
          </p>
        </div>
        {routingUnlocked ? (
          <Link
            href="/app/opportunities"
            className="shrink-0 text-[12px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            See all
          </Link>
        ) : null}
      </div>

      {showOpps ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {matches.slice(0, 2).map((match) => (
            <MatchCard
              key={match.opportunity.id}
              match={match}
              recordUrl={builderHandle ? `/b/${builderHandle}` : null}
            />
          ))}
        </div>
      ) : (
        <div className="border-l-2 border-border/50 pl-4">
          <div className="flex items-center gap-2.5">
            <StatusGlyph status="queued" size="md" />
            <p className="text-[14px] font-medium text-foreground">
              Buffalo opportunities that fit your work will surface here
            </p>
          </div>
          <p className="mt-2 max-w-[60ch] text-[13px] leading-6 text-foreground-secondary">
            {routingReason ||
              "As you ship and your record grows, the matcher routes events, grants, and programs that fit what you actually built — from a real, aggregated Buffalo corpus, never invented."}
          </p>
        </div>
      )}

      <ul className="flex flex-col gap-1">
        {steps.map((step) => {
          const row = (
            <span className="flex items-start gap-3 rounded-overlay py-2.5 pr-2">
              <span className="mt-0.5 shrink-0">
                <StatusGlyph status={step.done ? "done" : "queued"} size="md" />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-[13.5px] font-medium",
                    step.done ? "text-foreground-secondary" : "text-foreground",
                  )}
                >
                  {step.label}
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-5 text-foreground-tertiary">
                  {step.detail}
                </span>
              </span>
              {step.href && !step.done ? (
                <ArrowUpRight
                  aria-hidden
                  size={14}
                  className="mt-1 shrink-0 text-foreground-tertiary"
                />
              ) : null}
            </span>
          );
          return (
            <li key={step.key}>
              {step.href && !step.done ? (
                <Link
                  href={step.href}
                  className="focus-blue block transition-colors hover:bg-muted/40"
                >
                  {row}
                </Link>
              ) : (
                row
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
