import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  formatDisplayName,
  getContactLink,
  getProfileJsonUrl,
  getProfileUrl,
  hasVisibleProjectScope,
  isProfileShareToken,
  toPublicClientBuilder,
  toPublicClientProjects,
  toPublicClientVouches,
  withPublicLookupTimeout,
} from "./components/builderPageHelpers";
import type { PublicProjectClient } from "./components/publicTypes";
import { RecordBento } from "./components/RecordBento";
import { OwnerToolbar } from "./OwnerToolbar";
import { ProofActionBar } from "./ProofActionBar";

import { DEFAULT_PROFILE_THEME } from "@/constants/profileThemes";
import { curateProjects } from "@/lib/curation";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
import {
  getPublicWorkLog,
  resolveVisibleProjectIds,
} from "@/services/workEntryService";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ token?: string }>;
}

const getCachedBuilder = cache((handle: string, token?: string) =>
  withPublicLookupTimeout(getBuilderByHandle(handle, { shareToken: token })),
);

const NOT_FOUND_METADATA = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { handle } = await params;
  const { token } = await searchParams;
  let builder: Awaited<ReturnType<typeof getBuilderByHandle>> = null;

  try {
    builder = await getCachedBuilder(handle, token);
  } catch (_err) {
    return NOT_FOUND_METADATA;
  }

  if (!builder) {
    // Override the root index directive before the page body calls notFound().
    // A streamed App Router response may already have sent a 200 shell, so
    // the final metadata and semantic surface carry the crawler contract.
    return NOT_FOUND_METADATA;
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
    builder = await getCachedBuilder(handle, token);
  } catch (_err) {
    notFound();
  }

  if (!builder) {
    // The segment's not-found boundary renders the standard 404 UI and, for
    // the record's owner only (client-detected), swaps in the private-state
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

  // Public-visibility rule (single source: resolveVisibleProjectIds) — public
  // projects plus the exact shared-token project, minus any co-owned project
  // this builder has hidden from THEIR own record. Presence is per-owner:
  // hiding here never affects a co-owner's page.
  const visibleProjectIds = resolveVisibleProjectIds(
    builder.uid,
    projects,
    token,
  );
  const visibleProjects = projects.filter((p) => visibleProjectIds.has(p.id));
  // The single public-visibility chokepoint: one timeline of public work
  // entries, scoped to visible projects and sorted newest-first. The rule lives
  // in workEntryService.getPublicWorkLog and is applied nowhere else.
  const workLog = await getPublicWorkLog(builder.uid, {
    visibleProjectIds,
    limit: 50,
  });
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
  const clientBuilder = toPublicClientBuilder(builder, {
    githubStats: visibleGithubStats,
  });
  const contactLink = getContactLink(builder);
  const clientVisibleProjects: PublicProjectClient[] =
    toPublicClientProjects(visibleProjects);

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
        <div className="flex flex-col gap-10 md:gap-12">
          {/* The record as a wall of inspectable tiles — identity, featured
                work, about, cadence, skills, a vouch,
                links, and the rest of the work. Each tile is gated on real
                data; a sparse record renders a smaller, honest wall. */}
          <RecordBento
            builder={clientBuilder}
            handle={handle}
            token={profileToken}
            featuredProject={featuredProject}
            otherProjects={otherProjects}
            vouches={toPublicClientVouches(visibleVouches)}
            projectCount={visibleProjects.length}
            vouchCount={visibleVouches.length}
            workEntryCount={visibleWorkEntries.length}
            githubStats={clientBuilder.githubStats}
            nowMs={now.getTime()}
          />
        </div>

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
      </div>

      <OwnerToolbar handle={handle} privacy={builder.privacy} />
    </div>
  );

  return pageContent;
}
