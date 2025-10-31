import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/common/PagePlaceholder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ProjectWorkspacePageProps {
  params: { id: string };
}

export function generateMetadata({
  params,
}: ProjectWorkspacePageProps): Metadata {
  return {
    title: `Project Studio • ${params.id} • Buffalo Projects`,
    description:
      "Edit your project canvas, evidence, updates, and structured comments inside Buffalo Projects Studio.",
  };
}

export default function ProjectWorkspacePage({
  params,
}: ProjectWorkspacePageProps) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Project workspace
          </p>
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">
            {params.id.replace(/-/g, " ")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">Edit mode</Badge>
          <Button variant="outline" size="sm" className="rounded-full px-4">
            Snapshot
          </Button>
          <Button size="sm" className="rounded-full px-4">
            Publish
          </Button>
        </div>
      </header>
      <PagePlaceholder
        title="Builder canvas in progress"
        description="The full builder canvas—with Problem → Solution → Audience blocks, evidence strip, structured comments, and autosave—will render here as we finish migrating from the legacy workspace."
      />
    </div>
  );
}
