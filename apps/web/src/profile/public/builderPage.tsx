import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { NO_BACKGROUND, type Background } from "@/background/contracts";
import { readBackground } from "@/background/store";
import { getBuilderByHandle, resolveRetiredHandle } from "@/builders/service";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderRecordProjection,
} from "@/composition/publicBuilderReads";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import type { PresenceMark } from "@/presence/model";
import { marksFor } from "@/presence/store";
import {
  BesidePage,
  visitorHasBesidePage,
} from "@/profile/public/components/BesidePage";
import { formatDisplayName } from "@/profile/public/components/builderPageHelpers";
import { OwnerSwitch } from "@/profile/public/record/OwnerSwitch";
import { visitorFacts } from "@/profile/public/record/recordFacts";
import { RecordPage } from "@/profile/public/record/RecordPage";
import { recordView } from "@/profile/public/record/recordView";
import type { ImportState } from "@/projectImport/model";
import { readImportState } from "@/projectImport/store";
import { getSiteUrl } from "@/utils/env";
import { NO_WANTS, type Wants } from "@/wants/contracts";
import { readWants } from "@/wants/store";

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ token?: string }>;
}

/**
 * What the owner chose to let out beyond the public record: their Grid, the
 * nights they chose to show, what they're after and their past roles. Each is
 * read whole and trimmed to what is shown by `visitorFacts`. A failed read
 * propagates to the error boundary, like the record's own reads: an outage
 * must never pass for a builder who let nothing out.
 */
const OWNER_CHOICE_READERS = {
  getBuilderByHandle,
  readImportState,
  marksFor,
  readWants,
  readBackground,
};

async function ownerChoices(
  handle: string,
  token: string | undefined,
  read: typeof OWNER_CHOICE_READERS,
): Promise<{
  grid: ImportState | null;
  nights: PresenceMark[];
  wants: Wants;
  background: Background;
}> {
  const owner = await read.getBuilderByHandle(
    handle,
    token ? { shareToken: token } : undefined,
  );
  if (!owner) {
    return {
      grid: null,
      nights: [],
      wants: NO_WANTS,
      background: NO_BACKGROUND,
    };
  }
  const [grid, marks, wants, background] = await Promise.all([
    read.readImportState(owner.uid),
    read.marksFor(owner.uid),
    read.readWants(owner.uid),
    read.readBackground(owner.uid),
  ]);
  return {
    grid,
    // Only the nights the person chose to show.
    nights: marks.filter((mark) => mark.visible),
    wants,
    background,
  };
}

const NOT_FOUND_METADATA = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

export function createBuilderProofPage(
  readRecord: typeof resolvePublicBuilderRecord = resolvePublicBuilderRecord,
  resolveRetired: typeof resolveRetiredHandle = resolveRetiredHandle,
  choiceReaders: typeof OWNER_CHOICE_READERS = OWNER_CHOICE_READERS,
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
    const choices = await ownerChoices(handle, token, choiceReaders);
    const { builder } = projection;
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

    // The visitor's page: only what the owner let out, as Statements.
    const view = recordView(
      visitorFacts({
        projection,
        grid: choices.grid,
        wants: choices.wants,
        background: choices.background,
        profilesOpen: publicProfilesOpen(),
      }),
      "visitor",
    );
    // What sits beside the page. A visitor gets it only when there is
    // something to read; the owner always gets it, because their own credits
    // that are still waiting for an Organization are theirs to see and answer.
    const beside = { projection, nights: choices.nights };
    const visitorExtras = visitorHasBesidePage(beside) ? (
      <BesidePage {...beside} handle={handle} token={profileToken} />
    ) : null;
    const ownerExtras = (
      <BesidePage
        {...beside}
        handle={handle}
        token={profileToken}
        ownHandle={handle}
      />
    );

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <OwnerSwitch handle={handle} extras={ownerExtras}>
          <RecordPage view={view} nowMs={now.getTime()} rail={visitorExtras} />
        </OwnerSwitch>
      </>
    );
  }

  return { generateMetadata, BuilderProofPage };
}
