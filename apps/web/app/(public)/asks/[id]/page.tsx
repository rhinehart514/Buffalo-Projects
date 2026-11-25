import { recordIdSchema } from "@buffalo/schema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getBuilder } from "@/builders/service";
import { publicPageMetadata } from "@/lib/publicPages";
import { ProjectPageRoute } from "@/profile/public/project/ProjectPageRoute";
import { getPublicAskPlace } from "@/projectAsks/service";

export const dynamic = "force-dynamic";

/** An ask and the handle of the person whose Project it is on. */
const readAsk = cache(async (id: string) => {
  if (!recordIdSchema.safeParse(id).success) {
    return null;
  }
  const place = await getPublicAskPlace(id);
  if (!place) {
    return null;
  }
  const owner = await getBuilder(place.project.ownerId);
  return owner?.handle ? { ...place, handle: owner.handle } : null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const found = await readAsk(id);
  if (!found) {
    return publicPageMetadata({ title: "Ask not found" });
  }
  const { ask } = found;
  return publicPageMetadata({
    title: ask.title,
    description: ask.text,
    alternates: { canonical: ask.url },
  });
}

/**
 * An ask's own address is its Project's page with that ask leading and its
 * answer open: one object, not a second page about it.
 */
export default async function AskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const found = await readAsk(id);
  if (!found) {
    notFound();
  }
  return (
    <ProjectPageRoute
      handle={found.handle}
      projectRef={found.project.projectId}
      focusAskId={found.ask.id}
    />
  );
}
