import type { Project } from "@/types/domain";

/**
 * The three curation tiers that drive the calm-register record layout. Set by
 * the synthesis session and the owner toolbar; read here to lay out both the
 * public record (`/b/[handle]`) and the tend-mode workspace (`/app`).
 *
 *  - `featured` — the ONE strongest project, rendered FLAT at the top.
 *  - `foreground` — the inspectable project grid, sorted by `order`.
 *  - `quiet` — the de-emphasized kept-quiet strip.
 *
 * Absence resolves to `foreground` (the project schema's default). Curation is
 * independent of `privacy`: a `quiet` project is still as public as its privacy
 * allows — quiet means de-emphasized, never hidden.
 */
export type CurationTier = "featured" | "foreground" | "quiet";

export interface CuratedProjects<
  P extends Pick<Project, "curation" | "order">,
> {
  /** The single featured project, or null if none is marked. */
  featured: P | null;
  /** Foreground projects, ranked by `order`. */
  foreground: P[];
  /** Kept-quiet projects, ranked by `order`. */
  quiet: P[];
}

function byOrder(a: { order?: number }, b: { order?: number }): number {
  return (a.order ?? 0) - (b.order ?? 0);
}

/**
 * Partition projects into the three curation tiers. When more than one project
 * claims `featured` (a data inconsistency), only the first by `order` wins; the
 * rest fall back into foreground so nothing is silently dropped.
 */
export function curateProjects<P extends Pick<Project, "curation" | "order">>(
  projects: P[],
): CuratedProjects<P> {
  const sorted = [...projects].sort(byOrder);

  const featuredCandidates = sorted.filter((p) => p.curation === "featured");
  const featured = featuredCandidates[0] ?? null;

  const foreground: P[] = [];
  const quiet: P[] = [];

  for (const project of sorted) {
    if (project === featured) {
      continue;
    }
    if (project.curation === "quiet") {
      quiet.push(project);
    } else {
      // foreground is also the default for an absent curation field.
      foreground.push(project);
    }
  }

  return { featured, foreground, quiet };
}
