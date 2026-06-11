import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { AgentViewShell } from "./AgentViewShell";
import {
  SECTION_EMPTY_COPY,
  SECTION_EMPTY_EYEBROW,
  formatDisplayName,
  getContactLink,
  getProfileJsonUrl,
  getProfileUrl,
  hasVisibleProjectScope,
  isProfileShareToken,
  isProjectVisible,
  toPublicClientBuilder,
  toPublicClientProjects,
  toPublicClientVouches,
  toSerializable,
  withPublicLookupTimeout,
} from "./components/builderPageHelpers";
import { FeaturedProofPacket } from "./components/FeaturedProofPacket";
import { GitHubActivity } from "./components/GitHubActivity";
import { LanguageBar } from "./components/LanguageBar";
import { ProjectGrid } from "./components/ProjectGrid";
import { ProofPageIdentity } from "./components/ProofPageIdentity";
import { ProofPageJourney } from "./components/ProofPageJourney";
import type {
  PublicBuilder,
  PublicProjectClient,
} from "./components/publicTypes";
import { TopRepos } from "./components/TopRepos";
import { OwnerOnlyEmptyState } from "./OwnerOnlyEmptyState";
import { OwnerToolbar } from "./OwnerToolbar";
import { ProofActionBar } from "./ProofActionBar";
import { ViewTracker } from "./ViewTracker";

import { Badge, Card, CardMeta } from "@/components/ui-next";
import { DEFAULT_PROFILE_THEME } from "@/constants/profileThemes";
import { parseSectionOrder } from "@/constants/proofPageSections";
import type { ProofPageSection } from "@/constants/proofPageSections";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getMilestones as getLegacyMilestones,
  getProjectOwnerCredits,
  getVouchesForBuilder,
} from "@/services/domainService";
import { getMilestones as getNewMilestones } from "@/services/milestoneService";
import { getWorkEntries } from "@/services/workEntryService";
import type { Milestone, WorkEntry } from "@/types/domain";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ token?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { handle } = await params;
  const { token } = await searchParams;
  let builder: Awaited<ReturnType<typeof getBuilderByHandle>> = null;

  try {
    builder = await withPublicLookupTimeout(
      getBuilderByHandle(handle, { shareToken: token }),
    );
  } catch (_err) {
    notFound();
  }

  if (!builder) {
    // notFound() HERE — not only in the page body — is what makes the HTTP
    // status a real 404: metadata resolves before the first byte flushes,
    // while the loading.tsx Suspense boundary streams a 200 shell before the
    // page body's notFound() can run.
    notFound();
  }

  const displayName = formatDisplayName(builder.name);
  const description = builder.oneLiner || `${displayName}'s builder journey`;

  const siteUrl = getSiteUrl();
  const profileToken = isProfileShareToken(builder, token) ? token : undefined;
  const profileUrl = getProfileUrl(siteUrl, handle, profileToken);

  return {
    title: `${displayName} — Buffalo Projects`,
    description,
    alternates: {
      types: {
        "application/json": getProfileJsonUrl(siteUrl, handle, profileToken),
      },
    },
    openGraph: {
      title: `${displayName} — Buffalo Projects`,
      description,
      url: profileUrl,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${displayName} — Buffalo Projects`,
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

  let builder: Awaited<ReturnType<typeof getBuilderByHandle>> = null;

  try {
    builder = await withPublicLookupTimeout(
      getBuilderByHandle(handle, {
        shareToken: token,
      }),
    );
  } catch (_err) {
    notFound();
  }

  if (!builder) {
    // Real HTTP 404 — crawlers and curl must never get a 200 here. The
    // segment's not-found boundary renders the standard 404 UI and, for the
    // record's owner only (client-detected), swaps in the private-state
    // panel with the explicit publish action.
    notFound();
  }

  let legacyMilestones: Milestone[] = [];
  let newMilestones: Milestone[] = [];
  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let projects: Awaited<ReturnType<typeof getBuilderProjects>> = [];
  let workEntries: WorkEntry[] = [];

  try {
    [legacyMilestones, newMilestones, vouches, projects, workEntries] =
      await Promise.all([
        getLegacyMilestones(builder.uid),
        getNewMilestones(builder.uid),
        getVouchesForBuilder(builder.uid),
        getBuilderProjects(builder.uid),
        getWorkEntries(builder.uid, { publicOnly: true, limit: 50 }),
      ]);
  } catch (_err) {
    // Firestore indexes may not be ready yet — degrade gracefully
  }

  const siteUrl = getSiteUrl();
  const profileToken = isProfileShareToken(builder, token) ? token : undefined;
  const profileUrl = getProfileUrl(siteUrl, handle, profileToken);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: builder.name,
      url: profileUrl,
      ...(builder.bio ? { description: builder.bio } : {}),
      ...(builder.oneLiner ? { jobTitle: builder.oneLiner } : {}),
      ...(builder.avatarUrl ? { image: builder.avatarUrl } : {}),
    },
    potentialAction: {
      "@type": "ReadAction",
      target: getProfileJsonUrl(siteUrl, handle, profileToken),
      encodingFormat: "application/json",
    },
  };

  // Filter to public projects only (plus the exact shared project token), then
  // drop any co-owned project this builder has hidden from THEIR own record.
  // Presence is per-owner: hiding here never affects a co-owner's page.
  const visibleProjects = projects.filter(
    (p) =>
      isProjectVisible(p, token) &&
      !(p.ownerPageHidden ?? []).includes(builder.uid),
  );
  const visibleProjectIds = new Set(
    visibleProjects.map((project) => project.id),
  );
  const visibleWorkEntries = workEntries.filter((entry) =>
    hasVisibleProjectScope(entry.projectId, visibleProjectIds),
  );
  const visibleVouches = vouches.filter((vouch) =>
    hasVisibleProjectScope(vouch.projectId, visibleProjectIds),
  );
  const visibleLegacyMilestones = legacyMilestones.filter((milestone) =>
    hasVisibleProjectScope(milestone.projectId, visibleProjectIds),
  );
  const publishedNewMilestones = newMilestones.filter(
    (milestone) =>
      milestone.publishedAt &&
      hasVisibleProjectScope(milestone.projectId, visibleProjectIds),
  );
  const visibleGithubStats = filterGithubStatsToVisibleProjects(
    builder.githubStats,
    visibleProjects,
  );
  const publicBuilder: PublicBuilder = {
    ...builder,
    githubStats: visibleGithubStats ?? undefined,
  };
  const contactLink = getContactLink(publicBuilder);
  const clientBuilder = toPublicClientBuilder(publicBuilder);
  const clientLegacyMilestones = toSerializable(visibleLegacyMilestones);
  const clientNewMilestones = toSerializable(publishedNewMilestones);
  // Resolve "built with" credit for co-owned visible projects only (rare), then
  // attach the OTHER owners (everyone but this page's builder) to each client
  // project so the cards can render the credit.
  const ownerCreditsById = new Map<
    string,
    Awaited<ReturnType<typeof getProjectOwnerCredits>>
  >();
  await Promise.all(
    visibleProjects
      .filter((p) => (p.coOwnerIds?.length ?? 0) > 0)
      .map(async (p) => {
        ownerCreditsById.set(p.id, await getProjectOwnerCredits(p));
      }),
  );
  const clientVisibleProjects: PublicProjectClient[] = toPublicClientProjects(
    visibleProjects,
  ).map((p) => {
    const credits = ownerCreditsById.get(p.id);
    if (!credits || credits.length <= 1) {
      return p;
    }
    const coBuilders = credits
      .filter((c) => c.uid !== builder.uid)
      .map((c) => ({
        handle: c.handle,
        name: c.name,
        contribution: c.contribution ?? null,
      }));
    return { ...p, coBuilders };
  });
  const clientWorkEntries = toSerializable(visibleWorkEntries);
  const clientVouches = toPublicClientVouches(visibleVouches);

  // ── Section order ────────────────────────────────────────────────
  // Honors the builder's saved order + hidden blocks; falls back to a
  // role-aware default so a new builder gets a fitting page with zero edits.
  // Hidden blocks are simply excluded from the render order.
  const sectionOrder: ProofPageSection[] = parseSectionOrder(
    builder.sectionOrder,
    builder.track,
  )
    .filter((item) => item.visible)
    .map((item) => item.id);

  // ── Section registry ────────────────────────────────────────────
  const sectionRegistry: Record<ProofPageSection, ReactNode | null> = {
    languages:
      publicBuilder.githubStats?.languages &&
      Object.keys(publicBuilder.githubStats.languages).length > 0 ? (
        <LanguageBar languages={publicBuilder.githubStats.languages} />
      ) : null,

    "top-repos":
      publicBuilder.githubStats?.topRepos &&
      publicBuilder.githubStats.topRepos.length > 0 ? (
        <TopRepos topRepos={publicBuilder.githubStats.topRepos} />
      ) : null,

    // A single project is already shown in full as the featured packet above.
    // Rendering a grid that repeats it makes the page look padded, so the grid
    // only appears once there's more than one project to compare.
    projects:
      visibleProjects.length > 1 ? (
        <ProjectGrid
          projects={clientVisibleProjects}
          handle={handle}
          workEntries={clientWorkEntries}
          vouches={clientVouches}
          shareToken={token}
        />
      ) : null,

    vouches:
      visibleVouches.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Witnessed work</p>
              <h2 className="mt-2 text-[22px] font-semibold text-foreground">
                People who saw the work happen.
              </h2>
            </div>
            <Badge variant="secondary" appearance="light" size="lg">
              {visibleVouches.length} vouch
              {visibleVouches.length === 1 ? "" : "es"}
            </Badge>
          </div>
          <div className="grid gap-3">
            {visibleVouches.map((v) => (
              <Card key={v.id} variant="panel" padding="md" radius="xl">
                {v.text ? (
                  <p className="text-[15px] leading-7 text-foreground">
                    &ldquo;{v.text}&rdquo;
                  </p>
                ) : null}
                <div className="mt-4 grid gap-3 text-[12px] text-foreground-secondary sm:grid-cols-3">
                  {v.contribution ? (
                    <div>
                      <CardMeta className="block text-[10px] text-foreground-tertiary">
                        Contribution
                      </CardMeta>
                      <p>{v.contribution}</p>
                    </div>
                  ) : null}
                  {v.outcome ? (
                    <div>
                      <CardMeta className="block text-[10px] text-foreground-tertiary">
                        Outcome
                      </CardMeta>
                      <p>{v.outcome}</p>
                    </div>
                  ) : null}
                  {v.relationship ? (
                    <div>
                      <CardMeta className="block text-[10px] text-foreground-tertiary">
                        Relationship
                      </CardMeta>
                      <p>{v.relationship}</p>
                    </div>
                  ) : null}
                </div>
                <p className="mt-4 text-[12px] font-medium text-foreground">
                  {v.authorName}
                  {v.authorRole ? (
                    <span className="font-normal text-foreground-secondary">
                      {" "}
                      / {v.authorRole}
                    </span>
                  ) : null}
                </p>
              </Card>
            ))}
          </div>
        </div>
      ) : null,

    // Journey is the hero section — always render it. The component
    // handles its own empty state ("No milestones yet") so visitors
    // understand what this section is even for new builders.
    journey: (
      <ProofPageJourney
        builder={clientBuilder}
        milestones={clientLegacyMilestones}
        newMilestones={clientNewMilestones}
        projects={clientVisibleProjects}
        workEntries={clientWorkEntries}
        handle={handle}
        // Only pass commit activity when GitHub is connected — the
        // heatmap should not render an empty GitHub chart for
        // builders who aren't developers.
        commitActivity={clientBuilder.githubStats?.commitActivity}
        draftCount={projects.length - visibleProjects.length}
      />
    ),

    // Activity section: GitHub stats for devs, work entries for everyone else
    "github-activity": publicBuilder.githubStats ? (
      <GitHubActivity
        recentCommits={publicBuilder.githubStats.recentCommits}
        releases={publicBuilder.githubStats.releases}
        githubUsername={publicBuilder.githubUsername}
      />
    ) : null,

    metrics:
      builder.metricLabel && builder.metricValue ? (
        <div className="flex flex-col gap-2">
          <CardMeta>Impact</CardMeta>
          <Card variant="panel" padding="lg">
            <p className="text-2xl font-semibold text-foreground">
              {builder.metricValue}
            </p>
            <CardMeta className="mt-1 text-[10px] text-foreground-secondary">
              {builder.metricLabel}
            </CardMeta>
          </Card>
        </div>
      ) : null,

    opportunities: null,
  };

  const pageContent = (
    <div
      data-profile-theme={builder.theme ?? DEFAULT_PROFILE_THEME}
      className="min-h-screen bg-background"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="relative mx-auto flex max-w-[1000px] flex-col gap-10 px-6 py-14 sm:py-20 md:gap-12 md:px-8 md:py-28">
        {/* The record has two readers: the human view below, and the agent
            view (the JSON twin, rendered) the shell swaps in on toggle. */}
        <AgentViewShell handle={handle} token={profileToken}>
          <div className="flex flex-col gap-10 md:gap-12">
            {/* One work-record frame: identity + strongest work as a single
                object in the first viewport (WORK-SPEC §4.3). The packet
                renders flat inside the frame — never a card inside a card.
                When this is the only project, the embedded packet IS the
                projects section, so its wrapper carries the #projects
                anchor. */}
            <ProofPageIdentity
              builder={clientBuilder}
              siteUrl={siteUrl}
              projectCount={visibleProjects.length}
              vouchCount={visibleVouches.length}
              workEntryCount={visibleWorkEntries.length}
              featuredWork={
                clientVisibleProjects[0] ? (
                  <div
                    id={visibleProjects.length <= 1 ? "projects" : undefined}
                  >
                    <FeaturedProofPacket
                      handle={handle}
                      project={clientVisibleProjects[0]}
                      token={token}
                      sharedElement={visibleProjects.length === 1}
                      embedded
                    />
                  </div>
                ) : undefined
              }
            />

            {/* Ordered sections. One owner nudge at a time: when the timeline
                is empty the Journey section carries the single next-step
                nudge, so every per-section empty card stays hidden; otherwise
                only the FIRST empty section nudges. A stack of "nothing here
                yet" cards reads as a broken page, not a to-do list. */}
            {(() => {
              const journeyHasContent =
                clientNewMilestones.length > 0 ||
                clientLegacyMilestones.length > 0 ||
                clientWorkEntries.length > 0;
              let ownerNudgeShown = !journeyHasContent;
              return sectionOrder.map((sectionId) => {
                const node = sectionRegistry[sectionId];
                if (!node) {
                  const empty = SECTION_EMPTY_COPY[sectionId];
                  if (!empty) {
                    return null;
                  }
                  // A lone project is shown as the featured packet, not the grid —
                  // so don't nudge the owner that they have "no projects yet".
                  if (
                    sectionId === "projects" &&
                    visibleProjects.length === 1
                  ) {
                    return null;
                  }
                  if (ownerNudgeShown) {
                    return null;
                  }
                  ownerNudgeShown = true;
                  return (
                    <OwnerOnlyEmptyState
                      key={sectionId}
                      builderUid={builder.uid}
                      eyebrow={SECTION_EMPTY_EYEBROW[sectionId]}
                      message={empty.message}
                      actionLabel={empty.actionLabel}
                      actionHref={`/b/${handle}/edit`}
                    />
                  );
                }
                return (
                  <div
                    key={sectionId}
                    id={sectionId === "projects" ? "projects" : undefined}
                    // Sections settle in as the reader reaches them — scroll-driven,
                    // compositor-thread, static-visible where unsupported.
                    className="scroll-reveal"
                  >
                    {node}
                  </div>
                );
              });
            })()}
          </div>
        </AgentViewShell>

        <ProofActionBar
          name={builder.name}
          profileUrl={profileUrl}
          contactLink={contactLink}
          handle={handle}
          density="hero"
        />

        {/* Footer. */}
        <div className="pt-10 text-center">
          <p className="text-xs text-foreground-secondary/60">
            Built on Buffalo Projects ·{" "}
            <Link
              href="/join"
              className="text-foreground-secondary/60 transition-colors hover:text-foreground"
            >
              Show your work
            </Link>
            {" · "}
            <Link
              href="/agents"
              className="text-foreground-secondary/60 transition-colors hover:text-foreground"
              title="JSON + MCP readable for AI hiring agents"
            >
              Agent-readable
            </Link>
          </p>
        </div>
      </div>

      <ViewTracker handle={handle} />
      <OwnerToolbar
        builderUid={builder.uid}
        privacy={builder.privacy}
        sectionOrder={builder.sectionOrder}
        theme={builder.theme}
        track={builder.track}
      />
    </div>
  );

  return pageContent;
}
