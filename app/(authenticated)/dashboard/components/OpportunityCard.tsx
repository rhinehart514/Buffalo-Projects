"use client";

import { useState } from "react";

import type { Opportunity } from "@/types/accelerator";

const TYPE_COLORS: Record<Opportunity["type"], string> = {
  internship: "border-purple-500/30 bg-purple-500/10 text-purple-400",
  job: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  grant: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  mentorship: "border-blue-500/30 bg-blue-500/10 text-blue-400",
  event: "border-pink-500/30 bg-pink-500/10 text-pink-400",
  resource: "border-cyan-500/30 bg-cyan-500/10 text-cyan-400",
  collaboration: "border-orange-500/30 bg-orange-500/10 text-orange-400",
};

interface OpportunityCardProps {
  opportunity: Opportunity;
  orgLogoUrl?: string;
  matchedTags?: string[];
  isSaved?: boolean;
  onToggleSave?: (id: string) => void;
  onFlag?: (id: string) => void;
  isFlagged?: boolean;
  onApply?: (id: string) => void;
  hasApplied?: boolean;
}

export function OpportunityCard({
  opportunity,
  orgLogoUrl,
  matchedTags,
  isSaved,
  onToggleSave,
  onFlag,
  isFlagged,
  onApply,
  hasApplied,
}: OpportunityCardProps) {
  const [confirmingFlag, setConfirmingFlag] = useState(false);
  const hasLink = Boolean(opportunity.link?.trim());
  const Wrapper = hasLink ? "a" : "div";
  const wrapperProps = hasLink
    ? {
        href: opportunity.link,
        target: "_blank" as const,
        rel: "noopener noreferrer",
      }
    : {};

  return (
    <Wrapper
      {...wrapperProps}
      className="group relative block rounded-xl border border-border bg-card p-5 hover:border-primary/30 hover:bg-primary/[0.04] focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none transition-all"
    >
      {onToggleSave && (
        <button
          type="button"
          aria-label={isSaved ? "Unsave opportunity" : "Save opportunity"}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleSave(opportunity.id);
          }}
          className="absolute top-3 right-3 z-10 flex h-7 w-7 items-center justify-center rounded-md hover:bg-muted transition-colors"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill={isSaved ? "currentColor" : "none"}
            className={
              isSaved
                ? "text-primary"
                : "text-foreground/30 hover:text-muted-foreground transition-colors"
            }
          >
            <path
              d="M3 1.5h8a1 1 0 0 1 1 1v10l-5-3-5 3v-10a1 1 0 0 1 1-1Z"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground mb-1">
            {orgLogoUrl ? (
              <img
                src={orgLogoUrl}
                alt=""
                className="h-4 w-4 rounded-sm object-cover"
              />
            ) : (
              <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-muted text-[8px] font-medium text-muted-foreground">
                {opportunity.organization?.charAt(0) ?? "?"}
              </span>
            )}
            {opportunity.organization}
          </p>
          <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
            {opportunity.title}
          </p>
          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
            {opportunity.description}
          </p>
        </div>
        {hasLink && (
          <span
            className={`text-muted-foreground group-hover:text-primary/60 transition-colors shrink-0 ${onToggleSave ? "mr-6" : ""}`}
          >
            ↗
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 flex-wrap">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${TYPE_COLORS[opportunity.type]}`}
        >
          {opportunity.type}
        </span>
        {opportunity.deadline && (
          <span className="text-[10px] text-muted-foreground">
            Due{" "}
            {(() => {
              try {
                const d = new Date(opportunity.deadline);
                return isNaN(d.getTime())
                  ? opportunity.deadline
                  : d.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    });
              } catch (_err) {
                return opportunity.deadline;
              }
            })()}
          </span>
        )}
        {matchedTags && matchedTags.length > 0 && (
          <>
            {matchedTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] text-primary/70"
              >
                {tag}
              </span>
            ))}
          </>
        )}

        {/* Apply */}
        {onApply && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!hasApplied) {
                onApply(opportunity.id);
              }
            }}
            disabled={hasApplied}
            className={`rounded-full px-3 py-0.5 text-[10px] font-medium transition-colors ${
              hasApplied
                ? "border border-primary/20 bg-primary/5 text-primary/50 cursor-default"
                : "border border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
            }`}
          >
            {hasApplied ? "Applied" : "Apply with project page"}
          </button>
        )}

        {/* Flag / Report */}
        {onFlag && !isFlagged && (
          <span className="ml-auto">
            {confirmingFlag ? (
              <span className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground">
                  Report this opportunity?
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onFlag(opportunity.id);
                    setConfirmingFlag(false);
                  }}
                  className="rounded bg-destructive/10 border border-destructive/30 px-2 py-0.5 text-[10px] text-destructive hover:bg-destructive/20 transition-colors"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setConfirmingFlag(false);
                  }}
                  className="rounded bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:text-muted-foreground transition-colors"
                >
                  No
                </button>
              </span>
            ) : (
              <button
                type="button"
                aria-label="Report opportunity"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setConfirmingFlag(true);
                }}
                className="flex h-5 w-5 items-center justify-center rounded hover:bg-secondary transition-colors"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  className="text-foreground/20 hover:text-muted-foreground transition-colors"
                >
                  <path
                    d="M2 1v11M2 1h7l-2 3 2 3H2"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
          </span>
        )}
        {isFlagged && (
          <span className="ml-auto text-[10px] text-foreground/30">
            Reported
          </span>
        )}
      </div>
    </Wrapper>
  );
}
