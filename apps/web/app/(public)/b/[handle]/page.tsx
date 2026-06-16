import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AgentViewShell } from "./AgentViewShell";
import {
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
  withPublicLookupTimeout,
} from "./components/builderPageHelpers";
import { BuildingToward } from "./components/BuildingToward";
import type {
  PublicBuilder,
  PublicProjectClient,
} from "./components/publicTypes";
import { RecordBento } from "./components/RecordBento";
import { OwnerToolbar } from "./OwnerToolbar";
import { ProofActionBar } from "./ProofActionBar";
import { ViewTracker } from "./ViewTracker";

import { DEFAULT_PROFILE_THEME } from "@/constants/profileThemes";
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
  // Bare (non-narrative) entries drive the cadence tile — auto-logged work,
  // not milestones.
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
  // Resolve "built with" credit for co-owned visible projects only (rare), then
  // attach the OTHER owners (everyone but this page's builder) to each client
  // project so the tiles can render the credit.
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

  // ── Curation tiers ───────────────────────────────────────────────
  // The record reads by curation, not raw order: the strongest project leads
  // as the featured tile; the rest fill the bento as their own tiles. Absence
  // of an explicit `featured` mark falls back to the strongest foreground
  // project so a legacy-curated record still leads with its best work.
  const {
    featured: curatedFeatured,
    foreground: foregroundProjects,
    quiet: quietProjects,
  } = curateProjects(clientVisibleProjects);
  const featuredProject = curatedFeatured ?? foregroundProjects[0] ?? null;
  // Every other project becomes its own tile — never the featured one twice.
  const otherProjects = [...foregroundProjects, ...quietProjects].filter(
    (p) => p.id !== featuredProject?.id,
  );

  // A "thin" record has no published project. The sticky hero action bar and
  // the in-page footer band are chrome that must not out-mass an empty record —
  // suppress the sticky bar and the duplicate footer when there is nothing to
  // share yet (the global site footer still renders).
  const hasFeaturedWork = visibleProjects.length > 0;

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
      <div className="relative mx-auto flex max-w-[1100px] flex-col gap-10 px-6 pb-14 pt-6 sm:pb-20 sm:pt-8 md:gap-12 md:px-8 md:pb-28 md:pt-10">
        {/* The record has two readers: the human bento below, and the agent
            view (the JSON twin, rendered) the shell swaps in on toggle. */}
        <AgentViewShell handle={handle} token={profileToken}>
          <div className="flex flex-col gap-10 md:gap-12">
            {/* The record as a wall of inspectable tiles — identity, featured
                work, about, cadence, skills, a vouch, the agent-readable twin,
                links, and the rest of the work. Each tile is gated on real
                data; a sparse record renders a smaller, honest wall. */}
            <RecordBento
              builder={toPublicClientBuilder(publicBuilder)}
              handle={handle}
              token={profileToken}
              featuredProject={featuredProject}
              otherProjects={otherProjects}
              vouches={toPublicClientVouches(visibleVouches)}
              projectCount={visibleProjects.length}
              vouchCount={visibleVouches.length}
              workEntryCount={visibleWorkEntries.length}
              githubStats={visibleGithubStats ?? undefined}
              nowMs={now.getTime()}
            />

            {/* Forward-looking band: targets (events + opportunities) the
                record fits next. Reads only the public corpus + the builder's
                own public tags/track/skills — renders nothing without a live,
                actionable match. */}
            <BuildingToward
              builder={publicBuilder}
              projects={visibleProjects}
              now={now}
            />
          </div>
        </AgentViewShell>

        {/* The sticky share bar is hero-density only when there is real work to
            share. On a thin record it would float over empty canvas promoting a
            record with nothing to show, so it renders inline-quiet (or not at
            all when there is no contact channel either). */}
        {hasFeaturedWork ? (
          <ProofActionBar
            name={builder.name}
            profileUrl={profileUrl}
            contactLink={contactLink}
            handle={handle}
            density="hero"
          />
        ) : contactLink ? (
          <div className="flex justify-start">
            <ProofActionBar
              name={builder.name}
              profileUrl={profileUrl}
              contactLink={contactLink}
              handle={handle}
              density="compact"
            />
          </div>
        ) : null}

        {/* Footer — the in-page band duplicates the global site footer, so it
            only earns its place on a populated record. */}
        {hasFeaturedWork ? (
          <div className="pt-10 text-center">
            <p className="text-xs text-foreground-secondary">
              Built on Buffalo Projects ·{" "}
              <Link
                href="/join"
                className="text-foreground-secondary transition-colors hover:text-foreground"
              >
                Show your work
              </Link>
              {" · "}
              <Link
                href="/agents"
                className="text-foreground-secondary transition-colors hover:text-foreground"
                title="JSON + MCP readable for AI hiring agents"
              >
                Agent-readable
              </Link>
            </p>
          </div>
        ) : null}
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
