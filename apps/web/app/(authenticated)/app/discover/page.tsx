import { ProgramCard } from "../../../(public)/programs/components/ProgramCard";

import { DiscoverScreen } from "./DiscoverScreen";

import { listPrograms } from "@/services/programService";

export const revalidate = 60;

export default async function DiscoverPage() {
  const programs = await listPrograms({ limit: 6, upcomingOnly: true }).catch(
    () => [],
  );
  return (
    <DiscoverScreen
      programs={programs.map((p) => ({
        id: p.id,
        title: p.title,
        summary: p.summary,
        url: p.url,
        source: p.source,
        category: p.category,
        startAt: p.startAt,
        endAt: p.endAt,
        location: p.location,
        host: p.host,
        postedByHandle: p.postedByHandle,
        extractedBy: p.extractedBy,
        confidence: p.confidence,
        tags: p.tags,
        placeSlug: p.placeSlug,
        imageUrl: p.imageUrl,
        postedBy: p.postedBy,
        createdAt: p.createdAt,
      }))}
      ProgramCardComponent={ProgramCard}
    />
  );
}
