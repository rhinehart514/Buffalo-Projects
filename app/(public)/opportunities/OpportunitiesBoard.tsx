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
      className="inline-flex items-center rounded-full px-2 py-0.5 font-sans text-[11px] font-medium uppercase"
      style={{
        letterSpacing: "0.5px",
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.032)",
        color: "#8B8FA5",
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
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-sans text-[12px] font-medium"
      style={{
        background: "rgba(255,255,255,0.02)",
        border: urgent
          ? "1px solid rgba(245,158,11,0.2)"
          : "1px solid rgba(255,255,255,0.032)",
        color: urgent ? "#F59E0B" : "#8B8FA5",
      }}
    >
      <Clock size={12} strokeWidth={1.5} aria-hidden />
      {text}
    </span>
  );
}

function OpportunitySkeleton() {
  return (
    <div
      className="h-[180px] rounded-[20px] p-6"
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.04)",
      }}
    >
      <div className="h-5 w-20 animate-pulse rounded-full bg-white/[0.05]" />
      <div className="mt-8 h-5 w-4/5 animate-pulse rounded bg-white/[0.055]" />
      <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-white/[0.04]" />
      <div className="mt-5 flex gap-2">
        <div className="h-6 w-20 animate-pulse rounded-full bg-white/[0.045]" />
        <div className="h-6 w-16 animate-pulse rounded-full bg-white/[0.045]" />
        <div className="h-6 w-24 animate-pulse rounded-full bg-white/[0.045]" />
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
      className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors"
      style={{
        background: "transparent",
        border: saved
          ? "1px solid rgba(59,130,246,0.3)"
          : "1px solid rgba(255,255,255,0.04)",
        color: saved ? "#3B82F6" : "#8B8FA5",
      }}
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
      className="group relative rounded-[20px] p-6 transition-all duration-150 hover:-translate-y-0.5"
      style={{
        background: "rgba(255,255,255,0.024)",
        border: "1px solid rgba(255,255,255,0.063)",
        backdropFilter: "blur(56px)",
        WebkitBackdropFilter: "blur(56px)",
        boxShadow:
          "0 8px 40px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      <Link
        href={`/opportunities/${opp.id}`}
        className="absolute inset-0 rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgba(59,130,246,0.6)]"
        aria-label={`${opp.title} at ${opp.organization}`}
      />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <TypeTag type={opp.type} />
          <SaveButton oppId={opp.id} saved={saved} onToggle={onToggleSave} />
        </div>

        <h3 className="mt-2 font-sans text-[18px] font-semibold leading-snug text-[#EAEDF3]">
          {opp.title}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#8B8FA5]">
          <span>{opp.organization}</span>
          {opp.tags.find((t) => /remote|onsite|hybrid|buffalo|ny/i.test(t)) && (
            <>
              <MapPin
                size={12}
                strokeWidth={1.5}
                className="ml-1"
                aria-hidden
              />
              <span className="text-[#8B8FA5]">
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
                className="rounded-full px-2 py-0.5 text-[12px] font-medium"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.032)",
                  color: "#8B8FA5",
                }}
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
    <div
      className="rounded-[20px] py-16 text-center"
      style={{
        background: "rgba(255,255,255,0.024)",
        border: "1px solid rgba(255,255,255,0.063)",
      }}
    >
      <FilterX
        size={20}
        strokeWidth={1.5}
        className="mx-auto text-[#5C6078]"
        aria-hidden
      />
      <p className="mt-3 font-sans text-[14px] font-medium text-[#EAEDF3]">
        No matches for those filters.
      </p>
      <p className="mt-1 text-[13px] text-[#8B8FA5]">
        Try removing a type or clearing search.
      </p>
      <button
        onClick={onClear}
        className="mt-4 inline-flex h-9 items-center rounded-xl px-3 font-sans text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
        style={{ border: "1px solid rgba(255,255,255,0.04)" }}
      >
        Clear filters
      </button>
    </div>
  );
}

function EmptyContent() {
  return (
    <div
      className="rounded-[20px] py-16 text-center"
      style={{
        background: "rgba(255,255,255,0.024)",
        border: "1px solid rgba(255,255,255,0.063)",
      }}
    >
      <Briefcase
        size={20}
        strokeWidth={1.5}
        className="mx-auto text-[#5C6078]"
        aria-hidden
      />
      <p className="mt-3 font-sans text-[14px] font-medium text-[#EAEDF3]">
        Opportunities are coming.
      </p>
      <p className="mt-1 text-[13px] text-[#8B8FA5]">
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
      {/* Ambient indigo glow behind title */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(99,102,241,0.06) 0%, transparent 70%)",
          opacity: 0.3,
        }}
      />

      <div className="relative mx-auto max-w-[1200px]">
        {/* Header */}
        <header className="mb-7 grid gap-5 lg:grid-cols-[minmax(0,620px)_minmax(300px,1fr)] lg:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8B8FA5]">
              Visibility to opportunity
            </p>
            <h1 className="mt-3 font-sans text-[34px] font-semibold leading-[1.05] tracking-normal text-[#EAEDF3] sm:text-[46px]">
              Turn visibility into opportunity.
            </h1>
            <p className="mt-3 max-w-[620px] text-[15px] leading-6 text-[#8B8FA5]">
              Browse the board, then make the application stronger by sending a
              living page with projects, progress, proof, and vouches attached.
            </p>
          </div>
          <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-4 backdrop-blur-[56px]">
            <p className="text-[13px] leading-5 text-[#AAB3C4]">
              {status === "loaded"
                ? `${opportunities.length} ${
                    opportunities.length === 1 ? "opportunity" : "opportunities"
                  } updated daily.`
                : "Updated daily."}{" "}
              Opportunities get clearer once your page has one project and one
              dated update.
            </p>
            <Link
              href="/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew"
              className="mt-4 inline-flex h-9 items-center rounded-[12px] bg-[#EAEDF3] px-4 text-[13px] font-semibold text-[#0A0D14] transition-colors hover:bg-white"
            >
              Create page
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
                  className="h-8 rounded-full px-3 font-sans text-[13px] font-medium transition-all duration-150 active:scale-[0.97]"
                  style={
                    active
                      ? {
                          background: "rgba(59,130,246,0.06)",
                          border: "1px solid rgba(59,130,246,0.094)",
                          color: "#3B82F6",
                        }
                      : {
                          background: "rgba(255,255,255,0.02)",
                          border: "1px solid rgba(255,255,255,0.032)",
                          color: "#8B8FA5",
                        }
                  }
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
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5C6078]"
              aria-hidden
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role, skill, or org"
              aria-label="Search opportunities"
              className="opps-input h-10 w-full rounded-xl pl-9 pr-3 text-[14px] text-[#EAEDF3]"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort opportunities"
            className="opps-input h-10 appearance-none rounded-xl px-3 font-sans text-[13px] font-medium text-[#EAEDF3]"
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
          <div
            className="rounded-[20px] p-8 text-center"
            style={{
              background: "rgba(255,255,255,0.024)",
              border: "1px solid rgba(232,93,93,0.2)",
            }}
          >
            <p className="font-sans text-[14px] font-medium text-[#EAEDF3]">
              Couldn&rsquo;t load opportunities.
            </p>
            <p className="mt-1 text-[13px] text-[#8B8FA5]">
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
                  className="h-10 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 text-[13px] font-medium text-[#EAEDF3] transition-colors hover:bg-white/[0.06]"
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
