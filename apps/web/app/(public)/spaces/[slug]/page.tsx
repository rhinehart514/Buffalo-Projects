import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { loadSpaceRecordConnections } from "../spaceConnections";
import { SpacePublicView } from "../SpacePublicView";

import { resolvePublicSpaceProjection } from "@/composition/publicSpaces";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const SITE_URL = PUBLIC_SITE_URL;

interface Params {
  params: Promise<{ slug: string }>;
}

function spaceDescription(
  space: Awaited<ReturnType<typeof resolvePublicSpaceProjection>>,
): string {
  return (
    space?.authoredDescription ??
    "An operator-approved Space connected to local activity."
  );
}

const loadSpace = cache((slug: string) => resolvePublicSpaceProjection(slug));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const space = await loadSpace(slug);
  if (!space) {
    return publicPageMetadata({
      title: "Space not found",
      robots: { index: false, follow: false },
    });
  }
  const title = `${space.displayName} | Buffalo Projects`;
  return publicPageMetadata({
    title: { absolute: title },
    description: spaceDescription(space),
    alternates: { canonical: `${SITE_URL}/spaces/${space.slug}` },
  });
}

/** Public route for operator-approved active Spaces. */
export default async function PublicSpacePage({ params }: Params) {
  const { slug } = await params;
  const space = await loadSpace(slug);
  if (!space) {
    notFound();
  }

  const connections = await loadSpaceRecordConnections(space);
  return <SpacePublicView space={space} connections={connections} />;
}
