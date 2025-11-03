import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/common/PagePlaceholder";
import { Badge } from "@/components/ui/badge";

interface CollectionPageProps {
  params: { slug: string };
}

export function generateMetadata({ params }: CollectionPageProps): Metadata {
  return {
    title: `Collection • ${params.slug} • Buffalo Projects`,
    description:
      "Curated Buffalo Projects list featuring standout builders, cohorts, or labs.",
  };
}

export default function CollectionPage({ params }: CollectionPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-16 sm:px-6 lg:px-8">
      <header className="space-y-3">
        <Badge
          variant="outline"
          className="rounded-full text-xs uppercase tracking-[0.24em]"
        >
          Collection
        </Badge>
        <h1 className="font-display text-4xl text-foreground">
          {params.slug.replace(/-/g, " ")}
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Curated projects shared by Buffalo mentors, professors, or community
          leads. Collections unlock quick discovery for mentors and cohort
          leads.
        </p>
      </header>
      <PagePlaceholder
        title="Collection view coming soon"
        description="We’re finalizing the curator tools and read-only view for public collections. You’ll be able to highlight projects, share notes, and publish digest-ready lists."
      />
    </div>
  );
}
