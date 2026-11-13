import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { NO_BACKGROUND, type PastRole } from "@/background/contracts";
import { readBackground } from "@/background/store";
import { getBuilderByHandle, resolveRetiredHandle } from "@/builders/service";
import { UnderConstruction } from "@/components/public/UnderConstruction";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderRecordProjection,
} from "@/composition/publicBuilderReads";
import { DEFAULT_PROFILE_THEME } from "@/constants/profileThemes";
import { curateProjects } from "@/lib/curation";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import type { PresenceMark } from "@/presence/model";
import { ProfileNights } from "@/presence/ProfileNights";
import { marksFor } from "@/presence/store";
import { OwnerToolbar } from "@/profile/OwnerToolbar";
import {
  formatDisplayName,
  getContactLink,
} from "@/profile/public/components/builderPageHelpers";
import { PersonRecord } from "@/profile/public/components/PersonRecord";
import { ProjectsGrid } from "@/profile/public/components/ProjectsGrid";
import { RecordBento } from "@/profile/public/components/RecordBento";
import { ProofActionBar } from "@/profile/public/ProofActionBar";
import {
  profileGridRows,
  type ProfileGridRow,
} from "@/projectImport/profileGrid";
import { profileGridFinders } from "@/projectImport/profileGridFinders";
import { readImportState } from "@/projectImport/store";
import { personPulse } from "@/record/personPulse";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ token?: string }>;
}

/**
 * The public rows of the builder's GitHub-backed grid. A failure here must
 * never take the profile down, so it reads as no grid.
 */
async function publicGridRows(
  handle: string,
  token: string | undefined,
): Promise<{
  rows: ProfileGridRow[];
  nights: PresenceMark[];
  roles: PastRole[];
}> {
  try {
    const owner = await getBuilderByHandle(
      handle,
      token ? { shareToken: token } : undefined,
    );
    if (!owner) {
      return { rows: [], nights: [], roles: [] };
    }
    const [state, marks, background] = await Promise.all([
      readImportState(owner.uid),
      marksFor(owner.uid).catch(() => []),
      readBackground(owner.uid).catch(() => NO_BACKGROUND),
    ]);
    return {
      rows: state
        ? await profileGridRows(state, "public", profileGridFinders)
        : [],
      // Only the nights the person chose to show.
      nights: marks.filter((mark) => mark.visible),
      // Past roles only when the owner turned that on; their lines never.
      roles: background.shown ? background.roles : [],
    };
  } catch {
    return { rows: [], nights: [], roles: [] };
  }
}

const NOT_FOUND_METADATA = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

export function createBuilderProofPage(
  readRecord: typeof resolvePublicBuilderRecord = resolvePublicBuilderRecord,
  resolveRetired: typeof resolveRetiredHandle = resolveRetiredHandle,
) {
  const getCachedBuilder = cache(
    (handle: string, token: string | undefined, mode: "identity" | "full") =>
      readRecord({
        handle,
        ...(token ? { token } : undefined),
        siteUrl: getSiteUrl(),
        mode,
      }),
  );

  async function generateMetadata({
    params,
    searchParams,
  }: Props): Promise<Metadata> {
    const { handle } = await params;
    const { token } = await searchParams;
    const result = await getCachedBuilder(handle, token, "identity");
    if (result.status !== "found") {
      return NOT_FOUND_METADATA;
    }
    const projection = result.value;
    const { builder } = projection;

    const displayName = formatDisplayName(builder.name);
    const description = metaDescription(
      builder.oneLiner ||
        builder.bio ||
        `${displayName}'s projects and work, published on Buffalo Projects.`,
    );

    const siteUrl = getSiteUrl();
    const profileUrl = projection.profileUrl;
    // A link-only profile's card needs the same share token the page accepted.
    const ogImage = `${siteUrl}/api/og/builder/${handle}${
      projection.profileToken
        ? `?token=${encodeURIComponent(projection.profileToken)}`
        : ""
    }`;

    return publicPageMetadata({
      // The root layout applies a "%s | Buffalo Projects" title template, so the
      // bare name here renders as "Dev Builder | Buffalo Projects" — brand once,
      // not doubled. (og/twitter titles below are template-exempt, so they keep
      // the explicit brand for social cards.)
      title: displayName,
      description,
      alternates: {
        ...(projection.cacheScope === "private"
          ? undefined
          : { canonical: profileUrl }),
        types: {
          "application/json": projection.jsonUrl,
        },
      },
      openGraph: {
        title: `${displayName}`,
        description,
        url: profileUrl,
        images: [ogImage],
      },
      twitter: {
        card: "summary_large_image",
        title: `${displayName}`,
        description,
        images: [ogImage],
      },
      ...(projection.cacheScope === "private"
        ? { robots: { index: false, follow: false } }
        : undefined),
    });
  }

  function resolveRetiredHandle_(handle: string, token: string | undefined) {
    return resolveRetired(handle, token ? { shareToken: token } : undefined);
  }

  async function BuilderProofPage({ params, searchParams }: Props) {
    const { handle } = await params;
    const { token } = await searchParams;

    // Request-time clock, threaded into the target matcher so the trajectory
    // section's temporal buckets ('upcoming'/'rolling'/'past') never read a
    // stale module-load clock.
    const now = new Date();

    const result = await getCachedBuilder(handle, token, "full");
    if (result.status === "not-found") {
      // A handle its owner changed keeps pointing at that owner.
      const currentHandle = await resolveRetiredHandle_(handle, token);
      if (currentHandle) {
        redirect(
          `/b/${encodeURIComponent(currentHandle)}${
            token ? `?token=${encodeURIComponent(token)}` : ""
          }`,
        );
      }
      // The segment's not-found boundary renders the standard 404 UI and, for
      // the record's owner only (client-detected), swaps in the private-state
      // panel with the explicit publish action.
      notFound();
    }
    if (result.status === "unavailable") {
      throw new Error("Public Builder record is temporarily unavailable");
    }
    const projection = result.value as PublicBuilderRecordProjection;
    const {
      rows: gridRows,
      nights,
      roles,
    } = await publicGridRows(handle, token);
    const { builder, projects, vouches, workEntries } = projection;
    const profileToken = projection.profileToken;
    const profileUrl = projection.profileUrl;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      mainEntity: {
        "@type": "Person",
        name: builder.name,
        url: profileUrl,
        ...(builder.bio ? { description: builder.bio } : undefined),
        ...(builder.oneLiner ? { jobTitle: builder.oneLiner } : undefined),
        ...(builder.avatarUrl ? { image: builder.avatarUrl } : undefined),
      },
      potentialAction: {
        "@type": "ReadAction",
        target: projection.jsonUrl,
        encodingFormat: "application/json",
      },
    };

    // Bare (non-narrative) entries drive the cadence tile — auto-logged work,
    // not milestones.
    const visibleWorkEntries = workEntries.filter((entry) => !entry.narrative);
    const contactLink = getContactLink(builder);
    const pulse = personPulse({
      builder,
      projects,
      vouches,
      workEntries,
      credits: projection.organizationCredits,
      nowMs: now.getTime(),
    });

    // The record reads by curation, not raw order: the strongest project leads
    // as the featured tile; the rest fill the bento as their own tiles. Absence
    // of an explicit `featured` mark falls back to the strongest foreground
    // project so a legacy-curated record still leads with its best work.
    const {
      featured: curatedFeatured,
      foreground: foregroundProjects,
      quiet: quietProjects,
    } = curateProjects(projects);
    const featuredProject = curatedFeatured ?? foregroundProjects[0] ?? null;
    const otherProjects = [...foregroundProjects, ...quietProjects].filter(
      (p) => p.id !== featuredProject?.id,
    );

    // A "thin" record has no published project. The sticky hero action bar and
    // the in-page footer band are chrome that must not out-mass an empty record —
    // suppress the sticky bar and the duplicate footer when there is nothing to
    // share yet (the global site footer still renders).
    const hasFeaturedWork = projects.length > 0;

    const pageContent = (
      <div
        data-profile-theme={projection.theme ?? DEFAULT_PROFILE_THEME}
        className="min-h-screen bg-background"
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        {/* The public layout already clears the floating nav; avoid a second top offset. */}
        <div className="relative mx-auto flex max-w-[1180px] flex-col gap-10 px-6 pb-14 pt-6 sm:pb-20 sm:pt-8 md:gap-12 md:px-8 md:pb-28 md:pt-10">
          <div className="flex flex-col gap-10 md:gap-12">
            <UnderConstruction kind="builder" />
            <nav
              aria-label="Breadcrumb"
              className="-mb-4 flex items-center gap-2 text-sm text-foreground-secondary md:-mb-6"
            >
              <Link
                href="/builders"
                className="underline-offset-2 hover:underline focus-blue"
              >
                Builders
              </Link>
              <span aria-hidden="true">/</span>
              <span>{formatDisplayName(builder.name)}</span>
            </nav>
            {/* The record as a wall of inspectable tiles — identity, featured
                work, about, cadence, skills, a vouch,
                links, and the rest of the work. Each tile is gated on real
                data; a sparse record renders a smaller, honest wall. */}
            <PersonRecord roles={roles} making={gridRows} />
            <RecordBento
              builder={builder}
              shownSkills={projection.shownSkills}
              handle={handle}
              token={profileToken}
              featuredProject={featuredProject}
              otherProjects={otherProjects}
              vouches={vouches}
              projectCount={projects.length}
              workEntryCount={visibleWorkEntries.length}
              githubStats={builder.githubStats}
              nowMs={now.getTime()}
              organizationCredits={projection.organizationCredits}
              pulse={pulse}
              projectsGrid={
                <>
                  <ProjectsGrid
                    handle={handle}
                    profileUrl={profileUrl}
                    rows={gridRows}
                    contactHref={contactLink?.href ?? null}
                  />
                  <ProfileNights marks={nights} />
                </>
              }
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
              density="hero"
            />
          ) : contactLink ? (
            <div className="flex justify-start">
              <ProofActionBar
                name={builder.name}
                profileUrl={profileUrl}
                contactLink={contactLink}
                density="compact"
              />
            </div>
          ) : null}
        </div>

        <OwnerToolbar handle={handle} privacy={projection.privacy} />
      </div>
    );

    return pageContent;
  }

  return { generateMetadata, BuilderProofPage };
}
