"use client";

import {
  Bookmark,
  Briefcase,
  Clock,
  FilterX,
  MapPin,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { auth } from "@/services/firebase";
import { logger } from "@/utils/logger";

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
}

type FetchStatus = "loading" | "loaded" | "error";
type SortKey = "newest" | "deadline" | "az";

/* ── Type config (label only — no large color blocks per design rules) ── */

const TYPE_LABEL: Record<string, string> = {
  job: "Job",
  internship: "Internship",
  grant: "Grant",
  mentorship: "Mentorship",
  event: "Event",
  resource: "Resource",
  collaboration: "Collaboration",
  fellowship: "Fellowship",
};

const FILTER_TYPES: Array<{ value: string; label: string }> = [
  { value: "all", label: "All" },
  { value: "job", label: "Job" },
  { value: "internship", label: "Internship" },
  { value: "grant", label: "Grant" },
  { value: "mentorship", label: "Mentorship" },
  { value: "fellowship", label: "Fellowship" },
];

/* ── Helpers ── */

function deadlineDays(dateStr?: string): number | null {
  if (!dateStr) {
    return null;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return null;
  }
  return Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function formatDeadline(dateStr?: string): string | null {
  const days = deadlineDays(dateStr);
  if (days === null) {
    return null;
  }
  if (days < 0) {
    return "Closed";
  }
  if (days === 0) {
    return "Closes today";
  }
  if (days === 1) {
    return "Closes tomorrow";
  }
  if (days <= 7) {
    return `Closes in ${days} days`;
  }
  const d = new Date(dateStr!);
  return `Closes ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

/* ── Components ── */

function TypeTag({ type }: { type: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full border border-glass-border bg-glass-fill-elevated px-2 py-0.5 font-sans text-[11px] font-medium uppercase text-foreground-secondary"
      style={{
        letterSpacing: "0.5px",
      }}
    >
      {TYPE_LABEL[type] ?? type}
    </span>
  );
}

function DeadlineChip({ deadline }: { deadline?: string }) {
  const text = formatDeadline(deadline);
  if (!text) {
    return null;
  }
  const days = deadlineDays(deadline) ?? 999;
  const urgent = days >= 0 && days <= 7;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border bg-glass-fill-elevated px-2 py-1 font-sans text-[12px] font-medium ${
        urgent
          ? "border-warning/20 text-warning"
          : "border-glass-border text-foreground-secondary"
      }`}
    >
      <Clock size={12} strokeWidth={1.5} aria-hidden />
      {text}
    </span>
  );
}

function OpportunitySkeleton() {
  return (
    <div className="h-[180px] rounded-card border border-glass-border bg-glass-fill-elevated p-6">
      <div className="h-5 w-20 animate-pulse rounded-full bg-glass-fill-strong" />
      <div className="mt-8 h-5 w-4/5 animate-pulse rounded bg-glass-fill-strong" />
      <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-glass-fill" />
      <div className="mt-5 flex gap-2">
        <div className="h-6 w-20 animate-pulse rounded-full bg-glass-fill" />
        <div className="h-6 w-16 animate-pulse rounded-full bg-glass-fill" />
        <div className="h-6 w-24 animate-pulse rounded-full bg-glass-fill" />
      </div>
    </div>
  );
}

function SaveButton({
  oppId,
  saved,
  onToggle,
}: {
  oppId: string;
  saved: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      aria-label={saved ? "Remove bookmark" : "Save opportunity"}
      aria-pressed={saved}
      data-opp-id={oppId}
      className={`flex h-11 w-11 items-center justify-center rounded-xl border bg-transparent transition-colors ${
        saved
          ? "border-primary/30 text-primary"
          : "border-glass-border text-foreground-secondary hover:text-foreground"
      }`}
    >
      <Bookmark
        size={16}
        strokeWidth={1.5}
        fill={saved ? "currentColor" : "none"}
      />
    </button>
  );
}

function OpportunityCard({
  opp,
  saved,
  onToggleSave,
}: {
  opp: PublicOpportunity;
  saved: boolean;
  onToggleSave: () => void;
}) {
  return (
    <article
      className="group relative rounded-card border border-glass-border bg-glass-fill p-6 shadow-2xl backdrop-blur-surface transition-[background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5"
      style={{
        WebkitBackdropFilter: "blur(56px)",
      }}
    >
      <Link
        href={`/opportunities/${opp.id}`}
        className="absolute inset-0 rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        aria-label={`${opp.title} at ${opp.organization}`}
      />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <TypeTag type={opp.type} />
          <SaveButton oppId={opp.id} saved={saved} onToggle={onToggleSave} />
        </div>

        <h3 className="mt-2 font-sans text-[18px] font-semibold leading-snug text-foreground">
          {opp.title}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-foreground-secondary">
          <span>{opp.organization}</span>
          {opp.tags.find((t) => /remote|onsite|hybrid|buffalo|ny/i.test(t)) && (
            <>
              <MapPin
                size={12}
                strokeWidth={1.5}
                className="ml-1"
                aria-hidden
              />
              <span className="text-foreground-secondary">
                {opp.tags.find((t) =>
                  /remote|onsite|hybrid|buffalo|ny/i.test(t),
                )}
              </span>
            </>
          )}
        </p>

        {opp.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {opp.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-glass-border bg-glass-fill-elevated px-2 py-0.5 text-[12px] font-medium text-foreground-secondary"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {opp.deadline && (
          <div className="mt-4">
            <DeadlineChip deadline={opp.deadline} />
          </div>
        )}
      </div>
    </article>
  );
}

/* ── Empty States ── */

function EmptyFilter({ onClear }: { onClear: () => void }) {
  return (
    <div className="rounded-card border border-glass-border bg-glass-fill py-16 text-center">
      <FilterX
        size={20}
        strokeWidth={1.5}
        className="mx-auto text-foreground-tertiary"
        aria-hidden
      />
      <p className="mt-3 font-sans text-[14px] font-medium text-foreground">
        No matches for those filters.
      </p>
      <p className="mt-1 text-[13px] text-foreground-secondary">
        Try removing a type or clearing search.
      </p>
      <button
        onClick={onClear}
        className="mt-4 inline-flex h-9 items-center rounded-xl border border-glass-border px-3 font-sans text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
      >
        Clear filters
      </button>
    </div>
  );
}

function EmptyContent() {
  return (
    <div className="rounded-card border border-glass-border bg-glass-fill py-16 text-center">
      <Briefcase
        size={20}
        strokeWidth={1.5}
        className="mx-auto text-foreground-tertiary"
        aria-hidden
      />
      <p className="mt-3 font-sans text-[14px] font-medium text-foreground">
        Opportunities are coming.
      </p>
      <p className="mt-1 text-[13px] text-foreground-secondary">
        We add new ones regularly. Check back soon.
      </p>
    </div>
  );
}

/* ── Board ── */

const PAGE_SIZE = 12;

export function OpportunitiesBoard() {
  const router = useRouter();
  const [status, setStatus] = useState<FetchStatus>("loading");
  const [opportunities, setOpportunities] = useState<PublicOpportunity[]>([]);
  const [activeTypes, setActiveTypes] = useState<string[]>([]); // empty = all
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [visible, setVisible] = useState(PAGE_SIZE);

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

  // Hydrate saved IDs for the current user
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const user = auth?.currentUser;
      if (!user) {
        return;
      }
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/opportunities/saved", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as { savedOpportunities?: string[] };
        if (Array.isArray(data.savedOpportunities)) {
          setSavedIds(new Set(data.savedOpportunities));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          logger.warn("failed to hydrate saved opportunities", err);
        }
      }
    })();
    return () => controller.abort();
  }, []);

  // Debounce search
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(id);
  }, [search]);

  // Derived filtered + sorted list
  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let list = opportunities.filter((opp) => {
      if (activeTypes.length > 0 && !activeTypes.includes(opp.type)) {
        return false;
      }
      if (q) {
        const hay =
          `${opp.title} ${opp.organization} ${opp.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) {
          return false;
        }
      }
      return true;
    });

    if (sort === "az") {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sort === "deadline") {
      list = [...list].sort((a, b) => {
        const da = deadlineDays(a.deadline) ?? Infinity;
        const db = deadlineDays(b.deadline) ?? Infinity;
        return da - db;
      });
    }
    return list;
  }, [opportunities, activeTypes, debouncedSearch, sort]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [activeTypes, debouncedSearch, sort]);

  // Infinite scroll: load more when near bottom of list
  useEffect(() => {
    if (status !== "loaded") {
      return;
    }
    const onScroll = () => {
      const scrolled = window.innerHeight + window.scrollY;
      const threshold = document.body.offsetHeight - 200;
      if (scrolled >= threshold) {
        setVisible((v) => Math.min(v + PAGE_SIZE, filtered.length));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [status, filtered.length]);

  const toggleType = useCallback((type: string) => {
    setActiveTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  }, []);

  const clearAll = useCallback(() => {
    setActiveTypes([]);
    setSearch("");
  }, []);

  const handleToggleSave = useCallback(
    (id: string) => {
      const user = auth?.currentUser;
      if (!user) {
        toast("Sign in to save opportunities", {
          action: {
            label: "Sign in",
            onClick: () => {
              router.push("/signin?redirect=/opportunities");
            },
          },
        });
        return;
      }
      // Optimistic update.
      let willSave = false;
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          willSave = false;
        } else {
          next.add(id);
          willSave = true;
        }
        return next;
      });
      void (async () => {
        try {
          const token = await user.getIdToken();
          const res = await fetch(`/api/opportunities/${id}/save`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ saved: willSave }),
          });
          if (!res.ok) {
            throw new Error(`save failed (${res.status})`);
          }
        } catch (err) {
          logger.warn("save toggle failed; reverting", err);
          // Revert on failure.
          setSavedIds((prev) => {
            const next = new Set(prev);
            if (willSave) {
              next.delete(id);
            } else {
              next.add(id);
            }
            return next;
          });
          toast.error("Couldn't save. Try again.");
        }
      })();
    },
    [router],
  );

  const hasFilter = activeTypes.length > 0 || debouncedSearch.length > 0;
  const visibleResults = filtered.slice(0, visible);

  return (
    <div className="relative px-5 py-12 md:px-8 md:py-16 lg:px-10">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-primary-subtle opacity-30 blur-3xl"
      />

      <div className="relative mx-auto max-w-[1200px]">
        {/* Header */}
        <header className="mb-7 grid gap-5 lg:grid-cols-[minmax(0,620px)_minmax(300px,1fr)] lg:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
              Project to opportunity
            </p>
            <h1 className="mt-3 font-sans text-[34px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[46px]">
              Use your project where it matters.
            </h1>
            <p className="mt-3 max-w-[620px] text-[15px] leading-6 text-foreground-secondary">
              Browse the board, then make the application stronger by sending
              projects with progress, evidence, and vouches attached. The board
              is downstream of the project accelerator, not a generic job board.
            </p>
          </div>
          <div className="rounded-card border border-glass-border bg-glass-fill p-4 backdrop-blur-surface">
            <p className="text-[13px] leading-5 text-foreground-secondary">
              {status === "loaded"
                ? `${opportunities.length} ${
                    opportunities.length === 1 ? "opportunity" : "opportunities"
                  } updated daily.`
                : "Updated daily."}{" "}
              Opportunities get clearer once your page has one project and one
              dated update.
            </p>
            <Link
              href="/join"
              className="mt-4 inline-flex h-9 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background transition-colors hover:bg-foreground-secondary"
            >
              Drop a project
            </Link>
          </div>
        </header>

        {/* Filter row */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Opportunity type"
            className="flex flex-wrap gap-2"
          >
            {FILTER_TYPES.map((t) => {
              const isAll = t.value === "all";
              const active = isAll
                ? activeTypes.length === 0
                : activeTypes.includes(t.value);
              return (
                <button
                  key={t.value}
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => {
                    if (isAll) {
                      setActiveTypes([]);
                    } else {
                      toggleType(t.value);
                    }
                  }}
                  className={`h-8 rounded-full border px-3 font-sans text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                    active
                      ? "border-primary/10 bg-primary-subtle text-primary"
                      : "border-glass-border bg-glass-fill-elevated text-foreground-secondary hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full min-w-0 sm:w-auto sm:flex-1 sm:max-w-[280px]">
            <Search
              size={16}
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-tertiary"
              aria-hidden
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role, skill, or org"
              aria-label="Search opportunities"
              className="opps-input h-10 w-full rounded-xl pl-9 pr-3 text-[14px] text-foreground"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort opportunities"
            className="opps-input h-10 appearance-none rounded-xl px-3 font-sans text-[13px] font-medium text-foreground"
          >
            <option value="newest">Newest</option>
            <option value="deadline">Deadline: soonest</option>
            <option value="az">A–Z</option>
          </select>
        </div>

        {/* Loading skeletons */}
        {status === "loading" && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <OpportunitySkeleton key={i} />
            ))}
          </div>
        )}

        {/* Error */}
        {status === "error" && (
          <div className="rounded-card border border-destructive/20 bg-glass-fill p-8 text-center">
            <p className="font-sans text-[14px] font-medium text-foreground">
              Couldn&rsquo;t load opportunities.
            </p>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              Try refreshing the page.
            </p>
          </div>
        )}

        {/* Results */}
        {status === "loaded" && filtered.length > 0 && (
          <>
            <h2 className="sr-only">Opportunity list</h2>
            <div
              role="region"
              aria-live="polite"
              aria-label={`${filtered.length} opportunities`}
              className="grid grid-cols-1 gap-6 md:grid-cols-2"
            >
              {visibleResults.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opp={opp}
                  saved={savedIds.has(opp.id)}
                  onToggleSave={() => handleToggleSave(opp.id)}
                />
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setVisible((v) => Math.min(v + PAGE_SIZE, filtered.length))
                  }
                  className="h-10 rounded-full border border-glass-border bg-glass-fill-elevated px-4 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-strong"
                >
                  Show more opportunities
                </button>
              </div>
            )}
          </>
        )}

        {/* Empty states */}
        {status === "loaded" && filtered.length === 0 && hasFilter && (
          <EmptyFilter onClear={clearAll} />
        )}
        {status === "loaded" &&
          filtered.length === 0 &&
          !hasFilter &&
          opportunities.length === 0 && <EmptyContent />}
      </div>
    </div>
  );
}
