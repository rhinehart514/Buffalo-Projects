import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/common/PagePlaceholder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ProjectReviewPageProps {
  params: { id: string };
}

export function generateMetadata({ params }: ProjectReviewPageProps): Metadata {
  return {
    title: `Review • ${params.id} • Buffalo Projects`,
    description:
      "Leave structured mentor or instructor feedback with prompt tags, private notes, and pass/needs decisions.",
  };
}

export default function ProjectReviewPage({ params }: ProjectReviewPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Review mode
          </p>
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">
            {params.id.replace(/-/g, " ")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="rounded-full px-3">
            Comment-first
          </Badge>
          <Button size="sm" className="rounded-full px-4">
            Pass
          </Button>
          <Button variant="outline" size="sm" className="rounded-full px-4">
            Needs work
          </Button>
        </div>
      </header>
      <PagePlaceholder
        title="Structured review tooling migrating"
        description="Risk, Next, Resource, and Bug comment threads will appear here along with private instructor notes and helpful counts. We’re migrating them from the legacy workspace shortly."
      />
    </div>
  );
}
