"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { OpportunityCard } from "../components/OpportunityCard";

import { PageShell } from "@/components/page-shell";
import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

type FilterType = "all" | "saved" | Opportunity["type"];

const TYPES: FilterType[] = [
  "all",
  "saved",
  "internship",
  "job",
  "grant",
  "mentorship",
  "event",
  "resource",
  "collaboration",
];

const LAST_VISIT_KEY = "buffalo-opps-last-visit";

export default function DashboardOpportunities() {
  const { user } = useAuthStore();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [builderTags, setBuilderTags] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [newCount, setNewCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const lastVisitRef = useRef<string | null>(null);

  const fetchOpportunities = useCallback(async (requestedPage = 1) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        setError(true);
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      const [oppsRes, savedRes] = await Promise.all([
        fetch(`/api/opportunities?page=${requestedPage}&limit=20`, {
          headers,
          signal,
        }),
        fetch("/api/opportunities/saved", { headers, signal }),
      ]);

      if (!oppsRes.ok) {
        setError(true);
        return;
      }

      const data = (await oppsRes.json()) as {
        opportunities: Opportunity[];
        builderTags: string[];
        total: number;
        page: number;
        totalPages: number;
      };
      setOpportunities(data.opportunities ?? []);
      setBuilderTags(data.builderTags ?? []);
      setPage(data.page ?? 1);
      setTotalPages(data.totalPages ?? 1);

      if (savedRes.ok) {
        const savedData = (await savedRes.json()) as {
          savedOpportunities: string[];
        };
        setSavedIds(new Set(savedData.savedOpportunities ?? []));
      }

      // Count new opportunities since last visit
      const storedTimestamp = localStorage.getItem(LAST_VISIT_KEY);
      lastVisitRef.current = storedTimestamp;
      if (storedTimestamp) {
        const lastVisit = new Date(storedTimestamp).getTime();
        const newOpps = (data.opportunities ?? []).filter((opp) => {
          const createdAt =
            opp.createdAt instanceof Date
              ? opp.createdAt.getTime()
              : new Date(opp.createdAt as unknown as string).getTime();
          return !isNaN(createdAt) && createdAt > lastVisit;
        });
        setNewCount(newOpps.length);
      }

      // Update last visit timestamp after 3 seconds
      setTimeout(() => {
        localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString());
      }, 3000);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Request timed out. Try again.");
      }
      setError(true);
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void fetchOpportunities();
    }
  }, [user, fetchOpportunities]);

  const handleToggleSave = useCallback(async (id: string) => {
    // Optimistic update
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/opportunities/saved", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ opportunityId: id }),
      });

      if (!res.ok) {
        // Revert on failure
        setSavedIds((prev) => {
          const reverted = new Set(prev);
          if (reverted.has(id)) {
            reverted.delete(id);
          } else {
            reverted.add(id);
          }
          return reverted;
        });
        toast.error("Couldn\u2019t save opportunity. Try again.");
      }
    } catch {
      // Revert on failure
      setSavedIds((prev) => {
        const reverted = new Set(prev);
        if (reverted.has(id)) {
          reverted.delete(id);
        } else {
          reverted.add(id);
        }
        return reverted;
      });
      toast.error("Couldn\u2019t save opportunity. Try again.");
    }
  }, []);

  const handleFlag = useCallback(async (id: string) => {
    setFlaggedIds((prev) => new Set(prev).add(id));

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/opportunities", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ opportunityId: id }),
      });

      if (!res.ok) {
        setFlaggedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        const data = (await res.json()) as { error?: string };
        if (res.status === 409) {
          toast.error(data.error ?? "Already flagged.");
        } else {
          toast.error("Could not report opportunity.");
        }
      } else {
        toast.success("Opportunity reported. Thank you.");
      }
    } catch {
      setFlaggedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast.error("Could not report opportunity.");
    }
  }, []);

  const handlePageChange = useCallback(
    (newPage: number) => {
      setLoading(true);
      void fetchOpportunities(newPage);
    },
    [fetchOpportunities],
  );

  const filtered = opportunities.filter((opp) => {
    if (filter === "saved" && !savedIds.has(opp.id)) {
      return false;
    }
    if (filter !== "all" && filter !== "saved" && opp.type !== filter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        opp.title.toLowerCase().includes(q) ||
        opp.description.toLowerCase().includes(q) ||
        opp.organization?.toLowerCase().includes(q) ||
        opp.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const matchedCount = opportunities.filter((opp) =>
    opp.tags?.some((t) => builderTags.includes(t)),
  ).length;

  if (loading) {
    return (
      <PageShell title="Opportunities" maxWidth="3xl">
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-border bg-card"
            />
          ))}
        </div>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell title="Opportunities" maxWidth="3xl">
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load opportunities.
          </p>
          <button
            onClick={() => {
              setError(false);
              setLoading(true);
              void fetchOpportunities();
            }}
            className="mt-3 rounded-lg bg-primary/10 px-4 py-2 text-xs text-primary hover:bg-primary/20 transition-colors"
          >
            Try again
          </button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Opportunities"
      subtitle={
        <>
          Jobs, grants, and events matched to you
          {newCount > 0 && (
            <span className="ml-2 rounded-full bg-primary/20 border border-primary/30 px-2 py-0.5 text-[10px] font-medium text-primary">
              {newCount} new
            </span>
          )}
          {builderTags.length > 0 && matchedCount > 0 && (
            <span className="ml-2 text-xs text-muted-foreground">
              · {matchedCount} matched to your tags
            </span>
          )}
        </>
      }
      action={
        <Link
          href="/opportunities"
          className="text-xs text-muted-foreground hover:text-primary transition-colors no-underline"
        >
          Browse all →
        </Link>
      }
      maxWidth="3xl"
    >

      {/* Filters */}
      <div className="mb-4 space-y-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search opportunities..."
          aria-label="Search opportunities"
          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring/40 focus:outline-none"
        />
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`rounded-full px-3 py-1 text-[11px] transition-colors ${
                filter === t
                  ? "bg-primary/20 text-primary border border-primary/30"
                  : "bg-secondary text-muted-foreground border border-border hover:text-foreground/70"
              }`}
            >
              {t === "all"
                ? "All"
                : t === "saved"
                  ? `Saved${savedIds.size > 0 ? ` (${savedIds.size})` : ""}`
                  : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Builder tags */}
      {builderTags.length > 0 && (
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <span className="text-[10px] text-foreground/30">Your tags:</span>
          {builderTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] text-primary/70"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Results */}
      {filtered.length > 0 ? (
        <div className="space-y-2">
          {filtered.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              matchedTags={builderTags.filter((t) => opp.tags?.includes(t))}
              isSaved={savedIds.has(opp.id)}
              onToggleSave={(id) => void handleToggleSave(id)}
              onFlag={
                flaggedIds.has(opp.id) ? undefined : (id) => void handleFlag(id)
              }
              isFlagged={flaggedIds.has(opp.id)}
            />
          ))}
        </div>
      ) : filter === "saved" && savedIds.size === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No saved opportunities yet.
          </p>
          <p className="mt-1 text-xs text-foreground/30">
            Bookmark opportunities to find them quickly later.
          </p>
          <button
            onClick={() => setFilter("all")}
            className="mt-3 rounded-lg bg-primary/10 px-4 py-2 text-xs text-primary hover:bg-primary/20 transition-colors"
          >
            Browse all opportunities
          </button>
        </div>
      ) : opportunities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">No opportunities yet.</p>
          <p className="mt-1 text-xs text-foreground/30">
            Check back as the community posts new ones.
          </p>
          <Link
            href="/opportunities"
            className="mt-3 inline-block rounded-lg bg-primary/10 px-4 py-2 text-xs text-primary hover:bg-primary/20 transition-colors"
          >
            Browse public board
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">
            No opportunities match your filters.
          </p>
          <button
            onClick={() => {
              setFilter("all");
              setSearch("");
            }}
            className="mt-2 text-xs text-primary hover:text-primary"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            onClick={() => handlePageChange(page - 1)}
            disabled={page <= 1}
            className="rounded-lg border border-border bg-card px-4 py-2 text-xs text-muted-foreground hover:bg-secondary transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => handlePageChange(page + 1)}
            disabled={page >= totalPages}
            className="rounded-lg border border-border bg-card px-4 py-2 text-xs text-muted-foreground hover:bg-secondary transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </PageShell>
  );
}
