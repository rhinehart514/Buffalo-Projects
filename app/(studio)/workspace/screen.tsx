"use client";

import { formatDistanceToNow } from "date-fns";
import { PlusCircle, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { toast } from "sonner";

import { Skeleton } from "@/components/ui/Skeleton";
import { Badge, Button } from "@/components/unified";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/unified";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";

export function StudioShelfScreen() {
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const loading = useWorkspaceStore((state) => state.loading);
  const error = useWorkspaceStore((state) => state.error);
  const loadWorkspaces = useWorkspaceStore((state) => state.loadWorkspaces);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const sortedWorkspaces = useMemo(() => {
    return [...workspaces].sort((a, b) => {
      const aTime = a.lastModified ? new Date(a.lastModified).getTime() : 0;
      const bTime = b.lastModified ? new Date(b.lastModified).getTime() : 0;
      return bTime - aTime;
    });
  }, [workspaces]);

  const publishSummary = useMemo(() => {
    const ready = sortedWorkspaces.filter((workspace) => workspace.isPublic);
    const drafts = sortedWorkspaces.filter((workspace) => !workspace.isPublic);
    return {
      ready,
      drafts,
    };
  }, [sortedWorkspaces]);

  const hasWorkspaces = sortedWorkspaces.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Workspace
            </p>
            <h1 className="font-display text-3xl text-foreground sm:text-4xl">
              Personal Shelf
            </h1>
          </div>
          <Link href="/workspace/new" className="inline-flex">
            <Button size="sm" className="gap-2 rounded-full px-4">
              <PlusCircle className="size-4" />
              New project
            </Button>
          </Link>
        </div>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Project canvas, snapshots, and exports live here. Publish in under ten
          minutes and share safe public pages instantly.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <h2 className="text-xs uppercase tracking-[0.24em] text-muted-foreground/60">
            Projects
          </h2>
          {loading ? (
            <ShelfSkeleton />
          ) : !hasWorkspaces ? (
            <EmptyShelfState />
          ) : (
            <div className="grid gap-4">
              {sortedWorkspaces.map((workspace) => (
                <WorkspaceCard key={workspace.code} workspace={workspace} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-6 text-sm text-muted-foreground">
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
              Publish Gate
            </p>
            <div className="mt-4 space-y-3 text-sm text-foreground">
              <StatusRow
                label="Live"
                count={publishSummary.ready.length}
                hint="Visible in gallery"
              />
              <StatusRow
                label="Draft"
                count={publishSummary.drafts.length}
                hint="Needs publish proof"
              />
            </div>
          </section>
          {publishSummary.drafts.slice(0, 2).map((workspace) => (
            <section
              key={workspace.code}
              className="rounded-2xl border border-white/5 bg-white/[0.03] p-5"
            >
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
                Suggested action
              </p>
              <div className="mt-3 space-y-2 text-foreground">
                <p className="font-semibold">{workspace.projectName}</p>
                <p className="text-sm text-muted-foreground">
                  {getSuggestedAction(workspace)}
                </p>
              </div>
            </section>
          ))}
        </aside>
      </section>
    </div>
  );
}

function WorkspaceCard({ workspace }: { workspace: Workspace }) {
  const slug = workspace.code;
  const updatedLabel = workspace.lastModified
    ? formatDistanceToNow(new Date(workspace.lastModified), { addSuffix: true })
    : "Just now";
  const asks = getAsks(workspace);
  const documents = workspace.documents ?? [];

  return (
    <Card
      variant="interactive"
      className="p-0 transition hover:border-primary/50"
    >
      <Link href={`/project/${slug}`} className="flex flex-col gap-4 p-6">
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
          <span>{workspace.stage ?? "Draft"}</span>
          <span>{updatedLabel}</span>
        </div>
        <CardTitle className="text-xl text-foreground">
          {workspace.projectName || "Untitled project"}
        </CardTitle>
        <CardDescription className="text-sm leading-6 text-muted-foreground">
          {workspace.oneLiner ||
            workspace.description ||
            workspace.projectDescription ||
            "Add a one-liner so mentors know what you are building."}
        </CardDescription>
        <CardContent className="flex flex-wrap items-center gap-3 p-0">
          {asks.length > 0 ? (
            <Badge variant="secondary">
              Ask • {asks.slice(0, 2).join(", ")}
            </Badge>
          ) : (
            <Badge variant="secondary">Add your top ask</Badge>
          )}
          {documents.length > 0 ? (
            <Badge variant="secondary" className="gap-1">
              <Star className="size-3.5" />
              Evidence attached
            </Badge>
          ) : (
            <Badge variant="secondary">Add evidence</Badge>
          )}
          {workspace.isPublic ? (
            <Badge variant="secondary">Published</Badge>
          ) : null}
        </CardContent>
      </Link>
    </Card>
  );
}

function ShelfSkeleton() {
  return (
    <div className="grid gap-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <Card key={index} className="p-6">
          <Skeleton className="mb-3 h-4 w-1/3" />
          <Skeleton className="mb-2 h-6 w-1/2" />
          <Skeleton className="mb-4 h-4 w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}

function EmptyShelfState() {
  return (
    <Card className="border-dashed border-white/10 bg-white/[0.02] p-12 text-center">
      <div className="space-y-3">
        <p className="text-2xl font-semibold text-foreground">
          Create your first project
        </p>
        <p className="text-sm text-muted-foreground">
          Draft locally, sync later. Publishing to the gallery is optional.
        </p>
        <Link href="/workspace/new" className="inline-flex">
          <Button size="lg" className="rounded-full px-6">
            Start building
          </Button>
        </Link>
      </div>
    </Card>
  );
}

function StatusRow({
  label,
  count,
  hint,
}: {
  label: string;
  count: number;
  hint: string;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="flex flex-col text-muted-foreground">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="text-xs">{hint}</span>
      </div>
      <Badge variant="secondary">{count}</Badge>
    </div>
  );
}

function getAsks(workspace: Workspace): string[] {
  return (workspace.contextNotes ?? [])
    .filter((note) => note.category === "resource")
    .map((note) => note.title)
    .filter(Boolean)
    .slice(0, 3);
}

function getSuggestedAction(workspace: Workspace): string {
  const documents = workspace.documents ?? [];
  if (!workspace.description) {
    return "Add a short description to unlock mentor summaries.";
  }
  if (documents.length === 0) {
    return "Attach at least one piece of evidence (screenshot, deck, or PDF).";
  }
  if (!workspace.isPublic) {
    return "Flip on Publish to appear in the community gallery.";
  }
  return "Snapshot the canvas before sending to mentors.";
}
