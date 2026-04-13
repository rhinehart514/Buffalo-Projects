"use client";

import {
  IconBriefcase,
  IconCalendarEvent,
  IconCash,
  IconExternalLink,
  IconFlame,
  IconSearch,
  IconTrophy,
  IconUsers,
  IconWorld,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { type ComponentType, useCallback, useEffect, useState } from "react";

import { staggerContainer, staggerItem } from "@/lib/motion";

/* ── Types ── */

interface PublicOpportunity {
  id: string;
  title: string;
  description: string;
  organization: string;
  type:
    | "internship"
    | "job"
    | "grant"
    | "mentorship"
    | "event"
    | "resource"
    | "collaboration";
  tags: string[];
  deadline?: string;
  link: string;
  featured?: boolean;
  orgLogoUrl?: string;
  orgSlug?: string;
  orgWebsiteUrl?: string;
}

type FetchStatus = "loading" | "loaded" | "error";
type OpportunityIconProps = {
  size?: number | string;
  stroke?: number | string;
  className?: string;
};

/* ── Type badge config ── */

const TYPE_CONFIG: Record<
  string,
  { label: string; icon: ComponentType<OpportunityIconProps>; color: string }
> = {
  job: {
    label: "Job",
    icon: IconBriefcase,
    color: "border-blue-500/20 bg-blue-500/10 text-blue-400",
  },
  internship: {
    label: "Internship",
    icon: IconBriefcase,
    color: "border-cyan-500/20 bg-cyan-500/10 text-cyan-400",
  },
  grant: {
    label: "Grant",
    icon: IconCash,
    color: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
  },
  mentorship: {
    label: "Mentorship",
    icon: IconUsers,
    color: "border-violet-500/20 bg-violet-500/10 text-violet-400",
  },
  event: {
    label: "Event",
    icon: IconCalendarEvent,
    color: "border-amber-500/20 bg-amber-500/10 text-amber-400",
  },
  resource: {
    label: "Resource",
    icon: IconWorld,
    color: "border-rose-500/20 bg-rose-500/10 text-rose-400",
  },
  collaboration: {
    label: "Collaboration",
    icon: IconUsers,
    color: "border-pink-500/20 bg-pink-500/10 text-pink-400",
  },
  competition: {
    label: "Competition",
    icon: IconTrophy,
    color: "border-orange-500/20 bg-orange-500/10 text-orange-400",
  },
};

/* ── Helpers ── */

function formatDeadline(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return dateStr;
  }
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return "Closed";
  }
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  if (days <= 7) {
    return `${days}d left`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function isUrgent(dateStr?: string): boolean {
  if (!dateStr) {
    return false;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return false;
  }
  const days = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return days >= 0 && days <= 3;
}

/* ── Components ── */

function TypeBadge({ type }: { type: string }) {
  const config = TYPE_CONFIG[type] ?? {
    label: type,
    icon: IconWorld,
    color: "border-border bg-input text-muted-foreground",
  };
  const Icon = config.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${config.color}`}
    >
      <Icon size={10} stroke={1.5} />
      {config.label}
    </span>
  );
}

function TagPill({
  tag,
  active,
  onClick,
}: {
  tag: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
        active
          ? "border-primary/40 bg-primary/15 text-primary"
          : "border-border bg-card text-muted-foreground hover:border-primary/20 hover:text-foreground"
      }`}
    >
      {tag}
    </button>
  );
}

function OpportunityCard({
  opp,
  onTagClick,
}: {
  opp: PublicOpportunity;
  onTagClick: (tag: string) => void;
}) {
  const urgent = isUrgent(opp.deadline);

  return (
    <m.div variants={staggerItem} className="group relative">
      <div
        className={`rounded-xl border bg-card p-5 space-y-3 transition-colors hover:border-primary/20 ${
          opp.featured ? "border-primary/30" : "border-border"
        }`}
      >
        {/* Top row: type badge + deadline */}
        <div className="flex items-center justify-between gap-2">
          <TypeBadge type={opp.type} />
          {opp.deadline && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                urgent ? "text-amber-400" : "text-muted-foreground/60"
              }`}
            >
              {urgent && <IconFlame size={10} stroke={1.5} />}
              {formatDeadline(opp.deadline)}
            </span>
          )}
        </div>

        {/* Title */}
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
            {opp.featured && (
              <span className="text-primary mr-1" aria-label="Featured">
                *
              </span>
            )}
            {opp.title}
          </h3>
          <p className="text-xs text-muted-foreground">{opp.organization}</p>
        </div>

        {/* Description */}
        <p className="text-xs text-muted-foreground/80 leading-relaxed line-clamp-2">
          {opp.description}
        </p>

        {/* Tags */}
        {opp.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {opp.tags.slice(0, 4).map((tag) => (
              <button
                key={tag}
                onClick={() => onTagClick(tag)}
                className="rounded-full border border-border bg-input/50 px-2 py-0.5 text-[10px] text-muted-foreground hover:border-primary/20 hover:text-foreground transition-colors"
              >
                {tag}
              </button>
            ))}
            {opp.tags.length > 4 && (
              <span className="px-1 py-0.5 text-[10px] text-muted-foreground/40">
                +{opp.tags.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Link */}
        {opp.link && (
          <a
            href={opp.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors pt-1"
          >
            Learn more
            <IconExternalLink size={11} stroke={1.5} />
          </a>
        )}
      </div>
    </m.div>
  );
}

/* ── Empty State ── */

function EmptyState({ hasFilter }: { hasFilter: boolean }) {
  if (hasFilter) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 py-16 text-center space-y-3">
        <IconSearch
          size={24}
          stroke={1.5}
          className="mx-auto text-muted-foreground/40"
        />
        <p className="text-sm font-medium text-foreground">
          No matches for that filter.
        </p>
        <p className="text-xs text-muted-foreground">
          Try a different tag or clear your filters.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 py-16 text-center space-y-3">
      <p className="text-sm font-medium text-foreground">
        No opportunities yet. Check back soon.
      </p>
      <p className="text-xs text-muted-foreground max-w-sm mx-auto">
        We&apos;re curating grants, internships, and mentorships for Buffalo
        builders. Sign up to get notified when new opportunities drop.
      </p>
      <Link
        href="/signup"
        className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-medium text-foreground transition-all hover:brightness-110 mt-2"
      >
        Create your profile
        <span className="text-foreground/70">&rarr;</span>
      </Link>
    </div>
  );
}

/* ── Board ── */

export function OpportunitiesBoard() {
  const [status, setStatus] = useState<FetchStatus>("loading");
  const [opportunities, setOpportunities] = useState<PublicOpportunity[]>([]);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const res = await fetch("/api/opportunities/public", {
          signal: controller.signal,
        });
        if (!res.ok) {
          setStatus("error");
          return;
        }
        const data = (await res.json()) as {
          opportunities: PublicOpportunity[];
        };
        setOpportunities(data.opportunities ?? []);
        setStatus("loaded");
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setStatus("error");
        }
      }
    })();

    return () => controller.abort();
  }, []);

  const handleTagClick = useCallback((tag: string) => {
    setActiveTag((prev) => (prev === tag ? null : tag));
  }, []);

  const handleTypeClick = useCallback((type: string) => {
    setActiveType((prev) => (prev === type ? null : type));
  }, []);

  /* Derived data */
  const allTags = [...new Set(opportunities.flatMap((o) => o.tags))].sort();
  const allTypes = [...new Set(opportunities.map((o) => o.type))].sort();

  const filtered = opportunities.filter((opp) => {
    if (activeTag && !opp.tags.includes(activeTag)) {
      return false;
    }
    if (activeType && opp.type !== activeType) {
      return false;
    }
    return true;
  });

  const hasFilter = activeTag !== null || activeType !== null;

  return (
    <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-6xl space-y-8">
      {/* Header */}
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary/70 mb-2">
          Buffalo Ecosystem
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
          Opportunities
        </h1>
        <p className="mt-3 text-sm text-muted-foreground max-w-lg">
          Grants, internships, mentorships, and roles from the Buffalo builder
          community.
        </p>
      </div>

      {/* Filters */}
      {status === "loaded" && opportunities.length > 0 && (
        <div className="space-y-3">
          {/* Type filter row */}
          {allTypes.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {allTypes.map((type) => {
                const config = TYPE_CONFIG[type];
                const isActive = activeType === type;
                return (
                  <button
                    key={type}
                    onClick={() => handleTypeClick(type)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                      isActive
                        ? (config?.color ??
                          "border-primary/40 bg-primary/15 text-primary")
                        : "border-border bg-card text-muted-foreground hover:border-primary/20 hover:text-foreground"
                    }`}
                  >
                    {config?.label ?? type}
                  </button>
                );
              })}
              {hasFilter && (
                <button
                  onClick={() => {
                    setActiveTag(null);
                    setActiveType(null);
                  }}
                  className="rounded-full border border-border px-3 py-1 text-[11px] text-muted-foreground/50 hover:text-foreground transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {/* Tag pills */}
          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {allTags.slice(0, 15).map((tag) => (
                <TagPill
                  key={tag}
                  tag={tag}
                  active={activeTag === tag}
                  onClick={() => handleTagClick(tag)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loading */}
      {status === "loading" && (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-border bg-card p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-16 rounded-full bg-muted" />
              <div className="h-4 w-3/4 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="h-3 w-full rounded bg-muted" />
              <div className="flex gap-2 pt-1">
                <div className="h-5 w-12 rounded-full bg-muted" />
                <div className="h-5 w-14 rounded-full bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error */}
      {status === "error" && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-foreground">
            Failed to load opportunities.
          </p>
          <p className="text-xs text-muted-foreground">
            Try refreshing the page. If the problem persists, check back later.
          </p>
        </div>
      )}

      {/* Cards grid */}
      {status === "loaded" && filtered.length > 0 && (
        <m.div
          className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {filtered.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opp={opp}
              onTagClick={handleTagClick}
            />
          ))}
        </m.div>
      )}

      {/* Empty */}
      {status === "loaded" && filtered.length === 0 && (
        <EmptyState hasFilter={hasFilter} />
      )}

      {/* Submit CTA */}
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
        <p className="text-sm font-medium text-foreground">
          Know an opportunity we should list?
        </p>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          We&apos;re curating grants, programs, and resources for Buffalo
          builders. Reach out to add yours.
        </p>
        <a
          href="mailto:laney@buffaloprojects.com?subject=Opportunity Submission"
          className="inline-block mt-2 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
        >
          Submit an opportunity &rarr;
        </a>
      </div>
    </div>
  );
}
