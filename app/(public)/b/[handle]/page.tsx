import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { GitHubActivity } from "./components/GitHubActivity";
import { LanguageBar } from "./components/LanguageBar";
import { ProofPageBodyOfWork } from "./components/ProofPageBodyOfWork";
import { ProofPageIdentity } from "./components/ProofPageIdentity";
import { ProofPageJourney } from "./components/ProofPageJourney";
import { ProofPageProject } from "./components/ProofPageProject";
import { TopRepos } from "./components/TopRepos";
import EvaluatorBanner from "./EvaluatorBanner";
import { OwnerToolbar } from "./OwnerToolbar";
import { PrivacyGate } from "./PrivacyGate";
import { QRButton } from "./QRButton";
import { ScrollReveal } from "./ScrollReveal";
import { ShareButton } from "./ShareButton";
import { ViewTracker } from "./ViewTracker";

import { PROOF_PAGE_SECTIONS } from "@/constants/proofPageSections";
import type { ProofPageSection } from "@/constants/proofPageSections";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getMatchedOpportunities,
  getMilestones as getLegacyMilestones,
  getVouchesForBuilder,
  getWorkspaceByCode,
} from "@/services/acceleratorService";
import type { WorkspaceData } from "@/services/acceleratorService";
import { getMilestones as getNewMilestones } from "@/services/milestoneService";
import { getWorkEntries } from "@/services/workEntryService";
import type {
  Milestone,
  WeeklyMilestone,
  WorkEntry,
} from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ token?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle, { includePrivate: true });

  if (!builder) {
    return { title: "Builder Not Found — Buffalo Projects" };
  }

  const description =
    builder.oneLiner ||
    builder.projectDescription ||
    `${builder.name}'s builder journey`;

  const siteUrl = getSiteUrl();

  return {
    title: `${builder.name} — Buffalo Projects`,
    description,
    alternates: {
      types: {
        "application/json": `${siteUrl}/b/${handle}/json`,
      },
    },
    openGraph: {
      title: `${builder.name} — Buffalo Projects`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${builder.name} — Buffalo Projects`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
  };
}

export default async function BuilderProofPage({
  params,
  searchParams,
}: Props) {
  const { handle } = await params;
  const { token } = await searchParams;

  // Always load builder data — privacy is enforced client-side so owners
  // can view their own page. A true 404 (handle doesn't exist) still 404s.
  const builder = await getBuilderByHandle(handle, {
    includePrivate: true,
    shareToken: token,
  });

  if (!builder) {
    notFound();
  }

  // Determine if the page should show a privacy gate to non-owners
  const privacy =
    builder.privacy ?? (builder.profilePublic === false ? "private" : "public");
  const isPrivate = privacy === "private";

  let legacyMilestones: WeeklyMilestone[] = [];
  let newMilestones: Milestone[] = [];
  let opportunities: Awaited<ReturnType<typeof getMatchedOpportunities>> = [];
  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let workspace: WorkspaceData | null = null;
  let projects: Awaited<ReturnType<typeof getBuilderProjects>> = [];
  let workEntries: WorkEntry[] = [];

  try {
    [
      legacyMilestones,
      newMilestones,
      opportunities,
      vouches,
      projects,
      workEntries,
    ] = await Promise.all([
      getLegacyMilestones(builder.uid),
      getNewMilestones(builder.uid),
      getMatchedOpportunities(builder.tags),
      getVouchesForBuilder(builder.uid),
      getBuilderProjects(builder.uid),
      getWorkEntries(builder.uid, { publicOnly: true, limit: 50 }),
    ]);
    // Fetch workspace data if builder has one (for canvas → project page sync)
    if (builder.workspaceCode) {
      workspace = await getWorkspaceByCode(builder.workspaceCode);
    }
  } catch (_err) {
    // Firestore indexes may not be ready yet — degrade gracefully
  }

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: builder.name,
      url: `${siteUrl}/b/${handle}`,
      ...(builder.bio ? { description: builder.bio } : {}),
      ...(builder.oneLiner ? { jobTitle: builder.oneLiner } : {}),
      ...(builder.avatarUrl ? { image: builder.avatarUrl } : {}),
    },
    potentialAction: {
      "@type": "ReadAction",
      target: `${siteUrl}/b/${handle}/json`,
      encodingFormat: "application/json",
    },
  };

  // Filter to public projects only (or all if link-shared)
  const visibleProjects = projects.filter(
    (p) => p.privacy === "public" || p.privacy === "link" || token,
  );

  // ── Section order (with hidden section support) ──────────────────
  const rawOrder = builder.sectionOrder ?? [...PROOF_PAGE_SECTIONS];
  const hiddenSections = new Set<string>();
  const sectionOrder: ProofPageSection[] = [];

  for (const entry of rawOrder) {
    if (typeof entry === "string" && entry.startsWith("-")) {
      hiddenSections.add(entry.slice(1));
    } else if (
      typeof entry === "string" &&
      (PROOF_PAGE_SECTIONS as readonly string[]).includes(entry)
    ) {
      sectionOrder.push(entry as ProofPageSection);
    }
  }

  // Append any sections not in saved order
  for (const section of PROOF_PAGE_SECTIONS) {
    if (!sectionOrder.includes(section) && !hiddenSections.has(section)) {
      sectionOrder.push(section);
    }
  }

  // ── Section registry ────────────────────────────────────────────
  const sectionRegistry: Record<ProofPageSection, ReactNode | null> = {
    languages:
      builder.githubStats?.languages &&
      Object.keys(builder.githubStats.languages).length > 0 ? (
        <LanguageBar languages={builder.githubStats.languages} />
      ) : null,

    "top-repos":
      builder.githubStats?.topRepos &&
      builder.githubStats.topRepos.length > 0 ? (
        <TopRepos topRepos={builder.githubStats.topRepos} />
      ) : null,

    projects:
      visibleProjects.length > 0 ? (
        visibleProjects.length < 3 ? (
          <div className="space-y-4">
            {visibleProjects.map((project) => (
              <ProofPageProject
                key={project.id}
                project={project}
                handle={handle}
                milestones={legacyMilestones}
              />
            ))}
          </div>
        ) : (
          <ProofPageBodyOfWork
            projects={visibleProjects}
            milestones={legacyMilestones}
          />
        )
      ) : builder.projectUrl ? (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="aspect-video bg-input overflow-hidden relative">
            <iframe
              src={builder.projectUrl}
              title={`${builder.projectTitle || "Project"} preview`}
              className="w-full h-full border-0 pointer-events-none"
              sandbox="allow-scripts allow-same-origin"
              loading="lazy"
              tabIndex={-1}
              aria-hidden="true"
            />
            <div className="absolute inset-0" aria-hidden="true" />
          </div>
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-4">
              <a
                href={builder.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary/70 hover:text-primary transition-colors"
              >
                Try it ↗
              </a>
              {builder.githubRepoUrl && (
                <a
                  href={builder.githubRepoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary/70 hover:text-primary transition-colors"
                >
                  View on GitHub ↗
                </a>
              )}
            </div>
          </div>
        </div>
      ) : null,

    "project-thinking": workspace?.bmcData
      ? (() => {
          const blocks = Object.entries(workspace.bmcData);
          const filledBlocks = blocks.filter(
            ([, v]) => v.items && v.items.length > 0,
          );
          if (filledBlocks.length === 0) {
            return null;
          }

          const valueProp = workspace.bmcData["valuePropositions"]?.items;
          const customers = workspace.bmcData["customerSegments"]?.items;
          const solution = workspace.bmcData["yourSolution"]?.items;
          const stakeholders = workspace.bmcData["stakeholders"]?.items;

          return (
            <ScrollReveal>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    PROJECT THINKING
                  </p>
                  <Link
                    href={`/b/${handle}/project`}
                    className="text-xs text-primary/60 hover:text-primary transition-colors"
                  >
                    See full project →
                  </Link>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                  {valueProp && valueProp.length > 0 && (
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">
                        Value Proposition
                      </p>
                      <p className="text-sm text-foreground/70">
                        {valueProp.join(", ")}
                      </p>
                    </div>
                  )}
                  {solution && solution.length > 0 && (
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">
                        Solution
                      </p>
                      <p className="text-sm text-foreground/70">
                        {solution.join(", ")}
                      </p>
                    </div>
                  )}
                  {customers && customers.length > 0 && (
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">
                        Customer Segments
                      </p>
                      <p className="text-sm text-foreground/70">
                        {customers.join(", ")}
                      </p>
                    </div>
                  )}
                  {stakeholders && stakeholders.length > 0 && (
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">
                        Stakeholders
                      </p>
                      <p className="text-sm text-foreground/70">
                        {stakeholders.join(", ")}
                      </p>
                    </div>
                  )}
                  <p className="text-[10px] text-foreground/30">
                    {filledBlocks.length} of {blocks.length} blocks explored
                  </p>
                </div>
              </div>
            </ScrollReveal>
          );
        })()
      : null,

    vouches:
      vouches.length > 0 ? (
        <div className="space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            VOUCHES
          </p>
          {vouches.map((v) => (
            <div
              key={v.id}
              className="rounded-lg border border-border bg-card px-4 py-3 space-y-1"
            >
              <p className="text-sm italic text-muted-foreground">
                &ldquo;{v.text}&rdquo;
              </p>
              <p className="text-xs text-muted-foreground">
                &mdash; {v.authorName}, {v.authorRole}
              </p>
            </div>
          ))}
        </div>
      ) : null,

    // Journey is the hero section — always render it. The component
    // handles its own empty state ("No milestones yet") so visitors
    // understand what this section is even for new builders.
    journey: (
      <ProofPageJourney
        builder={builder}
        milestones={legacyMilestones}
        newMilestones={newMilestones}
        projects={visibleProjects}
        workEntries={workEntries}
        handle={handle}
        // Only pass commit activity when GitHub is connected — the
        // heatmap should not render an empty GitHub chart for
        // builders who aren't developers.
        commitActivity={builder.githubStats?.commitActivity}
      />
    ),

    // TODO: This section only shows GitHub commits/releases. It should
    // aggregate ALL WorkEntry sources (manual logs, milestone submissions,
    // design uploads, etc.) so non-dev builders see their activity too.
    "github-activity": builder.githubStats ? (
      <GitHubActivity
        recentCommits={builder.githubStats.recentCommits}
        releases={builder.githubStats.releases}
        githubUsername={builder.githubUsername}
      />
    ) : null,

    metrics:
      builder.metricLabel &&
      builder.metricValue &&
      visibleProjects.length === 0 ? (
        <ScrollReveal>
          <div className="space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              IMPACT
            </p>
            <div className="rounded-xl border border-border bg-card p-6">
              <p className="text-3xl font-bold text-foreground">
                {builder.metricValue}
              </p>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                {builder.metricLabel}
              </p>
            </div>
          </div>
        </ScrollReveal>
      ) : null,

    opportunities:
      opportunities.length > 0 ? (
        <ScrollReveal>
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
              Matched Opportunities
            </p>
            <div className="space-y-2">
              {opportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    {opp.link ? (
                      <a
                        href={opp.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-foreground/70 hover:text-primary transition-colors truncate block"
                      >
                        {opp.title}{" "}
                        <span className="text-foreground/30">↗</span>
                      </a>
                    ) : (
                      <p className="text-sm text-foreground/70 truncate">
                        {opp.title}
                      </p>
                    )}
                    {opp.organization && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {opp.organization}
                      </p>
                    )}
                  </div>
                  <span className="ml-3 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] text-primary capitalize">
                    {opp.type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      ) : null,
  };

  const pageContent = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EvaluatorBanner />
      <div className="mx-auto px-6 md:px-8 py-20 md:py-28 max-w-2xl space-y-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors font-mono"
        >
          &larr; Buffalo Projects
        </Link>

        {/* ── Identity (always first, not reorderable) ─────────────── */}
        <div className="space-y-5">
          <ProofPageIdentity builder={builder} siteUrl={siteUrl} />
          <div className="flex items-center gap-3">
            <ShareButton />
            <QRButton url={`${siteUrl}/b/${handle}`} name={builder.name} />
          </div>
        </div>

        {/* ── Ordered sections ──────────────────────────────────────── */}
        {sectionOrder.map((sectionId) => {
          const node = sectionRegistry[sectionId];
          if (!node) {
            return null;
          }
          return <div key={sectionId}>{node}</div>;
        })}

        {/* ── Footer (always last) ─────────────────────────────────── */}
        <div className="border-t border-border pt-10 text-center space-y-3">
          <p className="text-xs text-muted-foreground">
            Built with{" "}
            <Link
              href="/"
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Buffalo Projects
            </Link>
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/signup"
              className="text-sm text-primary/60 hover:text-primary transition-colors"
            >
              Create your page →
            </Link>
          </div>
        </div>
      </div>

      <ViewTracker handle={handle} />
      <OwnerToolbar builderUid={builder.uid} />
    </>
  );

  // Private profiles gate content behind client-side auth check
  if (isPrivate) {
    return (
      <PrivacyGate builderUid={builder.uid} builderName={builder.name}>
        {pageContent}
      </PrivacyGate>
    );
  }

  return pageContent;
}
