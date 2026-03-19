"use client";

import type { Opportunity } from "@/types/accelerator";

export const TYPE_COLORS: Record<Opportunity["type"], string> = {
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
  matchedTags?: string[];
}

export function OpportunityCard({
  opportunity,
  matchedTags,
}: OpportunityCardProps) {
  return (
    <a
      href={opportunity.link}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 hover:border-blue-500/30 hover:bg-blue-500/[0.04] focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] text-white/50 mb-1">
            {opportunity.organization}
          </p>
          <p className="text-sm font-medium text-white group-hover:text-blue-400 transition-colors">
            {opportunity.title}
          </p>
          <p className="mt-1 text-xs text-white/40 line-clamp-2">
            {opportunity.description}
          </p>
        </div>
        <span className="text-white/50 group-hover:text-blue-400/60 transition-colors shrink-0">
          ↗
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2 flex-wrap">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${TYPE_COLORS[opportunity.type]}`}
        >
          {opportunity.type}
        </span>
        {opportunity.deadline && (
          <span className="text-[10px] text-white/40">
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
              } catch {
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
                className="rounded-full bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-[10px] text-blue-400/70"
              >
                {tag}
              </span>
            ))}
          </>
        )}
      </div>
    </a>
  );
}
