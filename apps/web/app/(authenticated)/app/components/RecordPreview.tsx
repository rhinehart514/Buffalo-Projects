"use client";

/**
 * RecordPreview — how a stranger sees the record (the "send" face).
 *
 * The Preview half of the Tend/Preview toggle. It renders the owner's REAL data
 * through the SAME shared RecordCard object the tend surface uses — in preview
 * mode, read-only, identity foregrounded — so "what you tend is what you send"
 * is literally the same render and can't drift into a parallel mock.
 *
 * Only PUBLIC work shows here, exactly as a stranger at /b/[handle] would see
 * it: private projects are filtered out, so the builder previews their true
 * public surface, not their private workspace.
 */

import {
  projectClaim,
  projectEvidence,
  projectLastShipped,
  projectSkills,
  projectStatuses,
} from "../lib/recordCardProps";
import type { LogEntry } from "../lib/workLog";

import { RecordCard } from "@/components/ui/RecordCard";
import { curateProjects } from "@/lib/curation";
import type { Builder, Project } from "@/types/domain";

function PublicProjectCard({
  project,
  entries,
  featured,
}: {
  project: Project;
  entries: LogEntry[];
  featured: boolean;
}) {
  const hasAgent = entries.some((e) => e.actor.kind === "agent");
  const claim = projectClaim(project);
  const skills = projectSkills(project);
  const lastShipped = projectLastShipped(project, entries);
  return (
    <RecordCard
      variant={featured ? "featured" : "standard"}
      mode="preview"
      title={project.title}
      {...(claim ? { claim } : {})}
      {...(project.coverImageUrl
        ? { coverImageUrl: project.coverImageUrl }
        : {})}
      evidence={projectEvidence(entries)}
      evidenceCount={entries.length}
      {...(lastShipped ? { lastShipped } : {})}
      {...(skills ? { skills } : {})}
      status={projectStatuses(project, hasAgent)}
    />
  );
}

export function RecordPreview({
  builder,
  projects,
  log,
}: {
  builder: Pick<
    Builder,
    "name" | "handle" | "track" | "location" | "avatarUrl"
  >;
  projects: Project[];
  log: LogEntry[];
}) {
  // A stranger only ever sees public work — mirror that exactly.
  const publicProjects = projects.filter((p) => p.privacy === "public");
  const { featured, foreground, quiet } = curateProjects(publicProjects);
  const resolvedFeatured = featured ?? foreground[0] ?? null;
  const rest = [
    ...foreground.filter((p) => p.id !== resolvedFeatured?.id),
    ...quiet,
  ];
  const liveCount = publicProjects.filter(
    (p) => p.projectUrlStatus === "live",
  ).length;
  const meta = [builder.track, builder.location?.city ?? "Buffalo"]
    .filter(Boolean)
    .join(" · ");

  const entriesFor = (id: string) => log.filter((e) => e.projectId === id);

  if (publicProjects.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border bg-transparent px-5 py-8">
        <p className="text-[14px] font-medium text-foreground">
          Nothing is public yet.
        </p>
        <p className="mt-1 text-[13px] leading-6 text-foreground-secondary">
          A stranger would see an empty page. Make a project public in tend mode
          and it shows up here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-center gap-3">
        {builder.avatarUrl ? (
          <img
            src={builder.avatarUrl}
            alt=""
            className="size-11 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-[15px] font-semibold text-foreground-secondary"
          >
            {builder.name.trim().charAt(0).toUpperCase() || "?"}
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-[20px] font-semibold tracking-tight text-foreground">
            {builder.name}
          </span>
          <span className="block truncate text-[13px] text-foreground-secondary">
            {meta}
            {publicProjects.length > 0 ? (
              <>
                {" · "}
                {publicProjects.length}{" "}
                {publicProjects.length === 1 ? "project" : "projects"}
                {liveCount > 0 ? ` · ${liveCount} live` : null}
              </>
            ) : null}
          </span>
        </span>
      </header>

      <div className="flex flex-col gap-4">
        {resolvedFeatured ? (
          <PublicProjectCard
            project={resolvedFeatured}
            entries={entriesFor(resolvedFeatured.id)}
            featured
          />
        ) : null}
        {rest.map((project) => (
          <PublicProjectCard
            key={project.id}
            project={project}
            entries={entriesFor(project.id)}
            featured={false}
          />
        ))}
      </div>
    </div>
  );
}
