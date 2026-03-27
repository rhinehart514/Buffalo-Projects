"use client";

import {
  IconBrandLinkedin,
  IconBriefcase,
  IconFileText,
  IconUsers,
} from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageShell } from "@/components/page-shell";
import { getIdToken } from "@/lib/getIdToken";
import type { Builder, Opportunity } from "@/types/accelerator";

interface OrgData {
  organization: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string;
    linkedinUrl?: string;
    description?: string;
    memberUids: string[];
  };
  opportunities: Opportunity[];
  matches: {
    opportunity: Opportunity;
    builders: Builder[];
    matchedTags: string[][];
  }[];
  stats: {
    totalOpportunities: number;
    activeOpportunities: number;
    totalMatches: number;
  };
}

export default function OrgDashboardPage() {
  const params = useParams();
  const slug = params["slug"] as string;
  const [data, setData] = useState<OrgData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applications, setApplications] = useState<
    Array<{
      id: string;
      opportunityId: string;
      builderId: string;
      builderHandle: string;
      builderName: string;
      message?: string;
      status: string;
      createdAt: string;
    }>
  >([]);

  useEffect(() => {
    async function load() {
      try {
        const token = await getIdToken();
        if (!token) {
          setError("Not signed in");
          return;
        }
        const res = await fetch(`/api/org/${encodeURIComponent(slug)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(body.error ?? "Failed to load");
          return;
        }
        setData((await res.json()) as OrgData);

        // Fetch applications (non-critical)
        fetch(`/api/org/${encodeURIComponent(slug)}/applications`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              appData: {
                applications?: typeof applications;
              } | null,
            ) => {
              if (appData?.applications) {
                setApplications(appData.applications);
              }
            },
          )
          .catch(() => {
            // Non-critical — applications section just won't populate
          });
      } catch (err) {
        console.error("Failed to operation:", err);
        setError("Something went wrong");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [slug]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">
            {error === "You are not a member of this organization"
              ? "Access denied"
              : "Something went wrong"}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">{error}</p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { organization: org, matches, stats } = data;

  return (
    <PageShell
      title={org.name}
      subtitle={org.description}
      action={
        org.linkedinUrl ? (
          <a
            href={org.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all no-underline"
          >
            <IconBrandLinkedin size={14} />
            LinkedIn
          </a>
        ) : undefined
      }
      maxWidth="5xl"
    >
      {/* Stats */}
      <div className="mt-8 grid grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-colors">
          <div className="flex items-center gap-2 mb-3">
            <IconBriefcase size={14} className="text-muted-foreground" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Opportunities
            </span>
          </div>
          <p className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
            {stats.totalOpportunities}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            {stats.activeOpportunities} active
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-colors">
          <div className="flex items-center gap-2 mb-3">
            <IconUsers size={14} className="text-muted-foreground" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Builder matches
            </span>
          </div>
          <p className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
            {stats.totalMatches}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            across all opportunities
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-colors">
          <div className="flex items-center gap-2 mb-3">
            <IconUsers size={14} className="text-muted-foreground" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Members
            </span>
          </div>
          <p className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
            {org.memberUids.length}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            can post as {org.name}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-colors">
          <div className="flex items-center gap-2 mb-3">
            <IconFileText size={14} className="text-muted-foreground" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Applications
            </span>
          </div>
          <p className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
            {applications.length}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            via project pages
          </p>
        </div>
      </div>

      {/* Applications */}
      {applications.length > 0 && (
        <div className="mt-10 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            Applications
          </h2>
          <p className="text-xs text-muted-foreground">
            Builders who applied with their project page instead of a resume.
          </p>
          <div className="space-y-2">
            {applications.map((app) => {
              const opp = data?.opportunities.find(
                (o) => o.id === app.opportunityId,
              );
              return (
                <Link
                  key={app.id}
                  href={`/b/${app.builderHandle}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-card p-4 hover:border-primary/30 transition-colors no-underline"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary shrink-0">
                      {app.builderName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {app.builderName}
                      </p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        Applied to: {opp?.title || "Unknown opportunity"}
                        {app.message && ` \u00B7 "${app.message}"`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-3 shrink-0">
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(app.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span className="text-primary/60 text-xs">
                      View page &rarr;
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Opportunities + Matches */}
      <div className="mt-10 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Your Opportunities
          </h2>
          <Link
            href="/dashboard/opportunities"
            className="text-xs text-primary hover:text-primary/80 transition-colors"
          >
            Post new opportunity →
          </Link>
        </div>

        {matches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No opportunities posted yet.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Post opportunities and we&apos;ll match them to builders by
              skills.
            </p>
          </div>
        ) : (
          matches.map(({ opportunity: opp, builders, matchedTags }) => (
            <div
              key={opp.id}
              className="rounded-xl border border-border bg-card overflow-hidden"
            >
              {/* Opportunity header */}
              <div className="p-5 border-b border-border">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {opp.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {opp.type}
                      {opp.deadline ? ` · Due ${opp.deadline}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] rounded-full px-2 py-0.5 ${
                      opp.active
                        ? "bg-success/10 text-success border border-success/20"
                        : "bg-secondary text-muted-foreground border border-border"
                    }`}
                  >
                    {opp.active ? "Active" : "Inactive"}
                  </span>
                </div>
                {opp.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {opp.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Matched builders */}
              <div className="p-5">
                {builders.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {builders.length} matched builder
                      {builders.length !== 1 ? "s" : ""}
                    </p>
                    {builders.map((builder, i) => (
                      <Link
                        key={builder.uid}
                        href={`/b/${builder.handle}`}
                        className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 hover:border-primary/30 transition-colors no-underline"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {builder.avatarUrl ? (
                            <img
                              src={builder.avatarUrl}
                              alt=""
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                              {builder.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">
                              {builder.name}
                            </p>
                            {builder.oneLiner && (
                              <p className="text-[10px] text-muted-foreground truncate">
                                {builder.oneLiner}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1 ml-2">
                          {matchedTags[i]?.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] text-primary"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No builders match these tags yet. Matches appear as builders
                    join and set their skills.
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </PageShell>
  );
}
