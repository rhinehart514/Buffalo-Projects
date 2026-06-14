import { Link } from "next-view-transitions";

import type { PublicProjectClient } from "./publicTypes";

/**
 * QuietStrip — the de-emphasized "kept quiet" projects on the public record.
 *
 * These are projects the builder curated to `quiet`: still public (curation is
 * independent of privacy), just not foregrounded. They render inline and
 * understated — a single line each, no card chrome — so the record stays calm
 * and the foreground keeps the attention. Renders nothing when empty (no
 * filler).
 */
export function QuietStrip({
  projects,
  handle,
  shareToken,
}: {
  projects: PublicProjectClient[];
  handle: string;
  shareToken?: string;
}) {
  if (projects.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="eyebrow">Also built</p>
      <ul className="flex flex-col divide-y divide-border/50">
        {projects.map((project) => {
          const token =
            shareToken && project.privacy !== "public" ? shareToken : undefined;
          const href = `/b/${handle}/${project.slug || project.id}${
            token ? `?token=${encodeURIComponent(token)}` : ""
          }`;
          return (
            <li key={project.id}>
              <Link
                href={href}
                prefetch={false}
                className="flex items-baseline justify-between gap-3 py-2.5 text-foreground-secondary transition-colors hover:text-foreground"
              >
                <span className="min-w-0 truncate text-[14px]">
                  {project.title}
                </span>
                {project.stage ? (
                  <span className="shrink-0 text-[11px] text-foreground-tertiary">
                    {project.stage}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
