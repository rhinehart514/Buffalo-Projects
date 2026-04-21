"use client";

import {
  IconBookmark,
  IconBookmarkFilled,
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
import { type ComponentType, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/page-shell";
import {
  Filter,
  GlassCard,
  SkillChip,
  InlineBadge,
  EmptyState,
} from "@/components/ui-next";
import { dashboardStagger, staggerItem } from "@/lib/animations";

/* ── Types ── */

interface Opportunity {
  id: string;
  title: string;
  description: string;
  organization: string;
  type: string;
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

/* ── Opportunity Card ── */

function OpportunityCard({
  opp,
  saved,
  onTagClick,
  onToggleSave,
}: {
  opp: Opportunity;
  saved: boolean;
  onTagClick: (tag: string) => void;
  onToggleSave: (id: string) => void;
}) {
  const urgent = isUrgent(opp.deadline);
  const config = TYPE_CONFIG[opp.type];
  const Icon = config?.icon ?? IconWorld;

  const variant =
    opp.type === "grant"
      ? "success"
      : opp.type === "job" || opp.type === "internship"
        ? "info"
        : opp.type === "event"
          ? "warning"
          : "default";

  return (
    <m.div variants={staggerItem} className="group relative">
      <GlassCard
        variant={opp.featured ? "accent" : "default"}
        className="p-5 space-y-3"
      >
        {/* Top row: type badge + deadline + save */}
        <div className="flex items-center justify-between gap-2">
          <InlineBadge variant={variant} className="h-6 px-2 text-[10px]">
            <Icon size={10} stroke={1.5} className="mr-1" />
            {config?.label ?? opp.type}
          </InlineBadge>
          <div className="flex items-center gap-2">
            {opp.deadline && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                  urgent ? "text-warning" : "text-muted-foreground"
                }`}
              >
                {urgent && <IconFlame size={10} stroke={1.5} />}
                {formatDeadline(opp.deadline)}
              </span>
            )}
            <button
              onClick={() => onToggleSave(opp.id)}
              className="text-muted-foreground hover:text-primary transition-colors"
              aria-label={saved ? "Unsave opportunity" : "Save opportunity"}
            >
              {saved ? (
                <IconBookmarkFilled size={14} className="text-primary" />
              ) : (
                <IconBookmark size={14} stroke={1.5} />
              )}
            </button>
          </div>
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
          <p className="text-xs text-foreground-secondary">
            {opp.organization}
          </p>
        </div>

        {/* Description */}
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
          {opp.description}
        </p>

        {/* Tags */}
        {opp.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {opp.tags.slice(0, 4).map((tag) => (
              <SkillChip
                key={tag}
                skill={tag}
                size="sm"
                className="cursor-pointer"
                onClick={() => onTagClick(tag)}
              />
            ))}
            {opp.tags.length > 4 && (
              <span className="px-1 py-0.5 text-[10px] text-muted-foreground">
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
      </GlassCard>
    </m.div>
  );
}

/* ── Component ── */

export function OpportunitiesScreen() {
  const [status, setStatus] = useState<FetchStatus>("loading");
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<string | null>(null);

  // Fetch opportunities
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
          opportunities: Opportunity[];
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

  // Fetch saved opportunities
  useEffect(() => {
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const token = await getAuth().currentUser?.getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/opportunities/saved", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { savedIds: string[] };
          setSavedIds(new Set(data.savedIds ?? []));
        }
      } catch {
        // Saved state is best-effort
      }
    })();
  }, []);

  const handleToggleSave = useCallback(
    (id: string) => {
      const wasSaved = savedIds.has(id);
      // Optimistic update
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });

      void (async () => {
        try {
          const { getAuth } = await import("firebase/auth");
          const token = await getAuth().currentUser?.getIdToken();
          if (!token) {
            return;
          }
          const res = await fetch("/api/opportunities/saved", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ opportunityId: id }),
          });
          if (!res.ok) {
            // Revert on failure
            setSavedIds((prev) => {
              const next = new Set(prev);
              if (wasSaved) {
                next.add(id);
              } else {
                next.delete(id);
              }
              return next;
            });
            toast.error("Could not save opportunity.");
          }
        } catch {
          toast.error("Something went wrong.");
        }
      })();
    },
    [savedIds],
  );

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
    <PageShell
      title="Opportunities"
      subtitle="Grants, internships, mentorships, and roles from the Buffalo builder community"
      maxWidth="6xl"
    >
      {/* Filters */}
      {status === "loaded" && opportunities.length > 0 && (
        <div className="space-y-3 mb-8">
          {allTypes.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {allTypes.map((type) => {
                const config = TYPE_CONFIG[type];
                return (
                  <Filter
                    key={type}
                    active={activeType === type}
                    onClick={() => handleTypeClick(type)}
                  >
                    {config?.label ?? type}
                  </Filter>
                );
              })}
              {hasFilter && (
                <Filter
                  active={false}
                  onClick={() => {
                    setActiveTag(null);
                    setActiveType(null);
                  }}
                  className="opacity-60 hover:opacity-100"
                >
                  Clear
                </Filter>
              )}
            </div>
          )}

          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {allTags.slice(0, 15).map((tag) => (
                <SkillChip
                  key={tag}
                  skill={tag}
                  size="sm"
                  className={`cursor-pointer transition-all ${
                    activeTag === tag
                      ? "ring-1 ring-primary ring-offset-1 ring-offset-transparent"
                      : ""
                  }`}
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
            <GlassCard key={i} className="p-5 space-y-3 animate-pulse">
              <div className="h-4 w-16 rounded-full bg-glass-fill-elevated" />
              <div className="h-4 w-3/4 rounded bg-glass-fill-elevated" />
              <div className="h-3 w-1/2 rounded bg-glass-fill-elevated" />
              <div className="h-3 w-full rounded bg-glass-fill-elevated" />
            </GlassCard>
          ))}
        </div>
      )}

      {/* Error */}
      {status === "error" && (
        <GlassCard className="p-8 text-center space-y-2 border-destructive/20">
          <p className="text-sm font-medium text-foreground">
            Failed to load opportunities.
          </p>
          <p className="text-xs text-muted-foreground">
            Try refreshing the page.
          </p>
        </GlassCard>
      )}

      {/* Cards grid */}
      {status === "loaded" && filtered.length > 0 && (
        <m.div
          className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          variants={dashboardStagger}
          initial="initial"
          animate="animate"
        >
          {filtered.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opp={opp}
              saved={savedIds.has(opp.id)}
              onTagClick={handleTagClick}
              onToggleSave={handleToggleSave}
            />
          ))}
        </m.div>
      )}

      {/* Empty */}
      {status === "loaded" && filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch size={24} stroke={1.5} />}
          title={
            hasFilter ? "No matches for that filter" : "No opportunities yet"
          }
          description={
            hasFilter
              ? "Try a different tag or clear your filters."
              : "We're curating grants, internships, and mentorships for Buffalo builders. Check back soon."
          }
        />
      )}

      {/* Submit CTA */}
      <GlassCard className="mt-10 p-8 text-center space-y-2 border-dashed">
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
      </GlassCard>
    </PageShell>
  );
}
