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
import { BuildingToward } from "./components/BuildingToward";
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
import { QuietStrip } from "./components/QuietStrip";
import { TopRepos } from "./components/TopRepos";
import { OwnerOnlyEmptyState } from "./OwnerOnlyEmptyState";
import { OwnerToolbar } from "./OwnerToolbar";
import { ProofActionBar } from "./ProofActionBar";
import { ViewTracker } from "./ViewTracker";

import { Badge, Card, CardMeta } from "@/components/ui-next";
import { DEFAULT_PROFILE_THEME } from "@/constants/profileThemes";
import { parseSectionOrder } from "@/constants/proofPageSections";
import type { ProofPageSection } from "@/constants/proofPageSections";
import { curateProjects } from "@/lib/curation";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getProjectOwnerCredits,
  getVouchesForBuilder,
} from "@/services/domainService";
import { getWorkLog } from "@/services/workLogService";
import type { WorkEntry } from "@/types/domain";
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
  const description = builder.oneLiner || undefined;

  const siteUrl = getSiteUrl();
  const profileToken = isProfileShareToken(builder, token) ? token : undefined;
  const profileUrl = getProfileUrl(siteUrl, handle, profileToken);

  return {
    // The root layout applies a "%s | Buffalo Projects" title template, so the
    // bare name here renders as "Dev Builder | Buffalo Projects" — brand once,
    // not doubled. (og/twitter titles below are template-exempt, so they keep
    // the explicit brand for social cards.)
    title: displayName,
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

  // Request-time clock, threaded into the target matcher so the trajectory
  // section's temporal buckets ('upcoming'/'rolling'/'past') never read a
  // stale module-load clock.
  const now = new Date();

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

  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let projects: Awaited<ReturnType<typeof getBuilderProjects>> = [];

  try {
    [vouches, projects] = await Promise.all([
      getVouchesForBuilder(builder.uid),
      getBuilderProjects(builder.uid),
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
  // Converged read-model: one timeline unioning public work entries with
  // published + legacy milestones (folded into the work-entry shape), already
  // scoped to visible projects and sorted newest-first.
  let workLog: WorkEntry[] = [];
  try {
    workLog = await getWorkLog(builder.uid, {
      visibleProjectIds,
      publicOnly: true,
      workEntryLimit: 50,
    });
  } catch (_err) {
    // Firestore indexes may not be ready yet — degrade gracefully
  }
  // Bare (non-narrative) entries keep the per-project activity views unchanged;
  // ProjectGrid and project cards count auto-logged work, not milestones.
  const visibleWorkEntries = workLog.filter((entry) => !entry.narrative);
  const visibleVouches = vouches.filter((vouch) =>
    hasVisibleProjectScope(vouch.projectId, visibleProjectIds),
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
  const clientWorkLog = toSerializable(workLog);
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

  // ── Curation tiers ───────────────────────────────────────────────
  // The calm record reads top-down by curation, not raw order:
  //   featured (strongest, flat in the identity frame) → foreground grid →
  //   quiet strip ("also built", de-emphasized). Absence = foreground. When no
  //   project is explicitly marked `featured`, the strongest foreground project
  //   (first by order) leads the page so a record curated entirely by the old
  //   system still gets a featured packet.
  const {
    featured: curatedFeatured,
    foreground: foregroundProjects,
    quiet: quietProjects,
  } = curateProjects(clientVisibleProjects);
  const featuredProject = curatedFeatured ?? foregroundProjects[0] ?? null;
  // The foreground grid excludes whatever leads as the featured packet, so the
  // strongest project is never shown twice.
  const gridProjects = foregroundProjects.filter(
    (p) => p.id !== featuredProject?.id,
  );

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

    // Curation drives this section: the strongest project leads as the
    // featured packet in the identity frame above, the foreground tier renders
    // here as the inspectable grid, and the quiet tier trails as an
    // understated "also built" strip. A lone project IS the featured packet,
    // so the grid only appears once a second foreground project exists.
    projects:
      gridProjects.length > 0 || quietProjects.length > 0 ? (
        <div className="flex flex-col gap-10">
          {gridProjects.length > 0 ? (
            <ProjectGrid
              projects={gridProjects}
              handle={handle}
              workEntries={clientWorkEntries}
              vouches={clientVouches}
              shareToken={token}
            />
          ) : null}
          <QuietStrip
            projects={quietProjects}
            handle={handle}
            shareToken={token}
          />
        </div>
      ) : null,

    vouches:
      visibleVouches.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-4">
            <p className="eyebrow">Vouches</p>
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
        projects={clientVisibleProjects}
        workEntries={clientWorkLog}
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

    // Public, forward-looking lane: targets (events + opportunities) the
    // builder's record fits next. Reads only the public target corpus + the
    // builder's own public tags/track/skills — never private internals. The
    // component renders nothing when there's no live, actionable match.
    "building-toward": (
      <BuildingToward
        builder={publicBuilder}
        projects={visibleProjects}
        now={now}
      />
    ),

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
      {/* The public-layout <main> already adds pt-14 to clear the floating
          nav; a second large top pad here pushed identity below the fold on
          a sent link. Keep generous bottom breathing room, lead with the
          subject up top. */}
      <div className="relative mx-auto flex max-w-[1000px] flex-col gap-10 px-6 pb-14 pt-6 sm:pb-20 sm:pt-8 md:gap-12 md:px-8 md:pb-28 md:pt-10">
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
                featuredProject ? (
                  <div
                    id={
                      gridProjects.length === 0 && quietProjects.length === 0
                        ? "projects"
                        : undefined
                    }
                  >
                    <FeaturedProofPacket
                      handle={handle}
                      project={featuredProject}
                      token={token}
                      sharedElement={
                        gridProjects.length === 0 && quietProjects.length === 0
                      }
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
              const journeyHasContent = clientWorkLog.length > 0;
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
                      actionHref="/app"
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
