"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { OpportunityCard } from "../../(authenticated)/dashboard/components/OpportunityCard";

import { staggerContainer, staggerItem } from "@/lib/motion";
import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

type EnrichedOpportunity = Opportunity & {
  orgLogoUrl?: string;
  orgSlug?: string;
  orgWebsiteUrl?: string;
};

type FilterType = "all" | Opportunity["type"];

const TYPES: FilterType[] = [
  "all",
  "internship",
  "job",
  "grant",
  "mentorship",
  "event",
  "resource",
  "collaboration",
];

const PAGE_SIZE = 20;

// ── Submit Form (auth required) ─────────────────────────────────────

function SubmitForm({ onSubmitted }: { onSubmitted: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [organization, setOrganization] = useState("");
  const [type, setType] = useState<Opportunity["type"]>("internship");
  const [tags, setTags] = useState("");
  const [link, setLink] = useState("");
  const [deadline, setDeadline] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      toast.error("Title and description are required.");
      return;
    }

    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Sign in to submit an opportunity.");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/opportunities", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          organization: organization.trim() || undefined,
          type,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          link: link.trim() || undefined,
          deadline: deadline || undefined,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error || "Couldn\u2019t submit. Try again.");
        return;
      }

      toast.success("Opportunity posted!");
      setTitle("");
      setDescription("");
      setOrganization("");
      setType("internship");
      setTags("");
      setLink("");
      setDeadline("");
      onSubmitted();
    } catch {
      toast.error("Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-border bg-input px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/30 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="opp-title"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Title <span className="text-destructive">*</span>
          </label>
          <input
            id="opp-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="UX Design Intern — Summer 2026"
            maxLength={200}
            required
            aria-required="true"
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="opp-org"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Organization
          </label>
          <input
            id="opp-org"
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="Tech Buffalo"
            maxLength={100}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label
          htmlFor="opp-desc"
          className="mb-1 block text-xs text-muted-foreground"
        >
          Description <span className="text-destructive">*</span>
        </label>
        <textarea
          id="opp-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What is this opportunity? Who is it for?"
          maxLength={2000}
          rows={3}
          required
          aria-required="true"
          className={inputClass + " resize-none"}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="opp-type"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Type
          </label>
          <select
            id="opp-type"
            value={type}
            onChange={(e) => setType(e.target.value as Opportunity["type"])}
            className={inputClass}
          >
            {TYPES.filter((t) => t !== "all").map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="opp-link"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Link
          </label>
          <input
            id="opp-link"
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://..."
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="opp-deadline"
            className="mb-1 block text-xs text-muted-foreground"
          >
            Deadline
          </label>
          <input
            id="opp-deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label
          htmlFor="opp-tags"
          className="mb-1 block text-xs text-muted-foreground"
        >
          Tags (comma separated)
        </label>
        <input
          id="opp-tags"
          type="text"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="design, ai, healthcare"
          className={inputClass}
        />
      </div>
      <button
        onClick={() => void handleSubmit()}
        disabled={submitting || !title.trim() || !description.trim()}
        className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-foreground transition-all hover:brightness-110 disabled:opacity-50"
      >
        {submitting ? "Posting\u2026" : "Post opportunity"}
      </button>
    </div>
  );
}

// ── Main Board ──────────────────────────────────────────────────────

export function OpportunitiesBoard() {
  const { user } = useAuthStore();
  const isAuthenticated = !!user;
  const [opportunities, setOpportunities] = useState<EnrichedOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [filter, setFilter] = useQueryState("type", { defaultValue: "all" });
  const [search, setSearch] = useQueryState("q", { defaultValue: "" });
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);

  const fetchOpportunities = useCallback(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    setFetchFailed(false);
    fetch("/api/opportunities/public", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error("Failed to fetch");
        }
        return res.json();
      })
      .then((data: { opportunities: EnrichedOpportunity[] }) => {
        setOpportunities(data.opportunities ?? []);
      })
      .catch(() => {
        setFetchFailed(true);
      })
      .finally(() => {
        clearTimeout(timeout);
        setLoading(false);
      });

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    return fetchOpportunities();
  }, [fetchOpportunities]);

  // Reset page when filter or search changes
  useEffect(() => {
    setPage(1);
  }, [filter, search]);

  const filtered = useMemo(() => {
    let result = opportunities;
    if (filter !== "all") {
      result = result.filter((o) => o.type === filter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.description.toLowerCase().includes(q) ||
          o.organization?.toLowerCase().includes(q) ||
          o.tags?.some((t) => t.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [opportunities, filter, search]);

  const featured = useMemo(
    () => filtered.filter((o) => o.featured),
    [filtered],
  );

  const groupedByType = useMemo(() => {
    if (filter !== "all" || search.trim()) {
      return null;
    }
    const groups: Record<string, EnrichedOpportunity[]> = {};
    for (const opp of filtered) {
      const t = opp.type;
      if (!groups[t]) {
        groups[t] = [];
      }
      groups[t].push(opp);
    }
    return groups;
  }, [filtered, filter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="text-foreground selection:bg-primary/20">
      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-4xl space-y-8">
        {/* Header */}
        <div>
          <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider mb-2">
            Community
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
            Opportunities
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            Internships, jobs, grants, mentorships, and more from the community.
            {!isAuthenticated && " Sign in to see matches for your project."}
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all"
            >
              Join to get matched
              <span className="text-foreground/70">→</span>
            </Link>
            <button
              onClick={() => setShowForm(!showForm)}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {showForm ? "Cancel" : "Post an opportunity"}
            </button>
          </div>
        </div>

        {/* Submit form (collapsible, auth-gated) */}
        {showForm && (
          <div className="rounded-xl border border-border bg-card p-6">
            {isAuthenticated ? (
              <>
                <p className="mb-4 text-sm font-medium text-foreground">
                  Share an opportunity with the community
                </p>
                <SubmitForm
                  onSubmitted={() => {
                    setShowForm(false);
                    setLoading(true);
                    fetchOpportunities();
                  }}
                />
              </>
            ) : (
              <div className="text-center py-4">
                <p className="text-sm text-muted-foreground">
                  Sign in to post an opportunity.
                </p>
                <Link
                  href="/signin"
                  className="mt-3 inline-block rounded-lg bg-primary/10 px-4 py-2 text-xs text-primary hover:bg-primary/20 transition-colors"
                >
                  Sign in
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Search + Type filter — only show when there are opportunities to filter */}
        {!loading && opportunities.length > 0 && (
          <div className="space-y-3">
            <input
              type="text"
              value={search}
              onChange={(e) => void setSearch(e.target.value)}
              placeholder="Search opportunities..."
              aria-label="Search opportunities"
              className="w-full rounded-lg border border-border bg-input px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/30 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
            <div className="flex flex-wrap gap-2">
              {TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => void setFilter(type)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    filter === type
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground/70"
                  }`}
                >
                  {type === "all" ? `All (${opportunities.length})` : type}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary" />
          </div>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && (
          <>
            {fetchFailed ? (
              <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  Couldn&apos;t load opportunities right now.
                </p>
                <button
                  onClick={() => {
                    setLoading(true);
                    fetchOpportunities();
                  }}
                  className="mt-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : opportunities.length === 0 && !isAuthenticated ? (
              /* Pre-launch teaser for public visitors */
              <div className="space-y-6">
                <div className="rounded-xl border border-border bg-card p-8">
                  <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider mb-4">
                    Coming soon
                  </p>
                  <h2 className="text-xl font-semibold text-foreground">
                    Opportunities matched to what you build
                  </h2>
                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-lg">
                    Internships, jobs, grants, mentorships, and collaborations
                    from organizations in the Buffalo ecosystem and beyond.
                    Matched to your project page — what you built, not just what
                    you claim.
                  </p>
                  <div className="mt-6 space-y-2">
                    {[
                      {
                        type: "Internship",
                        org: "Tech Buffalo",
                        title: "UX Design Intern — Summer 2026",
                      },
                      {
                        type: "Grant",
                        org: "43North",
                        title: "Startup Builder Grant",
                      },
                      {
                        type: "Mentorship",
                        org: "Community",
                        title: "Senior dev offering office hours",
                      },
                    ].map((example) => (
                      <div
                        key={example.title}
                        className="flex items-center gap-3 rounded-lg border border-border bg-background p-3"
                      >
                        <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                          {example.type}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-foreground truncate">
                            {example.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {example.org}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">
                    Example opportunities. Real listings will come from local
                    organizations and the builder community.
                  </p>
                </div>

                <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
                  <p className="text-base text-foreground">
                    The opportunity board is coming soon.
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Builders and organizations will post real opportunities
                    here.
                  </p>
                  <Link
                    href="/signup"
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
                  >
                    Join to get matched →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  {opportunities.length === 0
                    ? "No opportunities posted yet."
                    : search.trim()
                      ? `No results for \u201c${search}\u201d.`
                      : "No opportunities match this filter."}
                </p>
                {opportunities.length === 0 && !showForm && (
                  <button
                    onClick={() => setShowForm(true)}
                    className="mt-3 text-sm text-primary hover:text-primary transition-colors"
                  >
                    Be the first — post an opportunity →
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* Featured */}
        {!loading && featured.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider">
              Featured
            </p>
            <m.div
              className="space-y-3"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              {featured.map((opp) => (
                <m.div
                  key={opp.id}
                  variants={staggerItem}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <OpportunityCard
                    opportunity={opp}
                    orgLogoUrl={opp.orgLogoUrl}
                  />
                </m.div>
              ))}
            </m.div>
          </div>
        )}

        {/* Feed — grouped by type when showing all, flat list when filtered */}
        {!loading && paged.length > 0 && groupedByType ? (
          <div className="space-y-8">
            {Object.entries(groupedByType).map(([type, opps]) => (
              <div key={type} className="space-y-3">
                <p className="text-xs font-medium text-muted-foreground capitalize">
                  {type}s
                </p>
                <m.div
                  className="space-y-3"
                  variants={staggerContainer}
                  initial="hidden"
                  animate="show"
                >
                  {opps.map((opp) => (
                    <m.div
                      key={opp.id}
                      variants={staggerItem}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <OpportunityCard
                        opportunity={opp}
                        orgLogoUrl={opp.orgLogoUrl}
                      />
                    </m.div>
                  ))}
                </m.div>
              </div>
            ))}
          </div>
        ) : (
          !loading &&
          paged.length > 0 && (
            <m.div
              className="space-y-3"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              {paged.map((opp) => (
                <m.div
                  key={opp.id}
                  variants={staggerItem}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <OpportunityCard
                    opportunity={opp}
                    orgLogoUrl={opp.orgLogoUrl}
                  />
                </m.div>
              ))}
            </m.div>
          )
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30"
            >
              ← Prev
            </button>
            <span className="text-xs text-muted-foreground">
              {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30"
            >
              Next →
            </button>
          </div>
        )}

        {/* Get involved — mentors + orgs */}
        <div className="rounded-xl border border-border bg-card p-8 space-y-6">
          <div>
            <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider mb-2">
              Get involved
            </p>
            <h2 className="text-xl font-semibold text-foreground">
              Support the builders here
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-lg">
              You don&apos;t have to be building something to make an impact.
              Post opportunities, vouch for builders you know, or share your
              expertise.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              href="/mentor"
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors no-underline"
            >
              <p className="text-sm font-medium text-foreground">
                Give feedback or mentor
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Office hours, intros, async feedback — you choose.
              </p>
            </Link>
            <Link
              href="/for-organizations"
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors no-underline"
            >
              <p className="text-sm font-medium text-foreground">
                Set up your organization
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Private dashboard, auto-matched builders, LinkedIn linked.
              </p>
            </Link>
            <Link
              href="/builders"
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors no-underline"
            >
              <p className="text-sm font-medium text-foreground">
                Browse builders
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                See who&apos;s building, vouch for someone you know.
              </p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
