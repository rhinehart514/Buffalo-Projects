import type { Milestone, WorkEntry } from "@/types/accelerator";

import type { PROOF_PAGE_SECTIONS } from "@/constants/proofPageSections";

import type {
  PublicBuilder,
  PublicProject,
  PublicVouch,
} from "./publicTypes";

type ProofPageSection = (typeof PROOF_PAGE_SECTIONS)[number];

// ── Serialization ───────────────────────────────────────────────────

export function serializeValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeValue(item));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [
        key,
        serializeValue(nested),
      ]),
    );
  }

  return value;
}

export function toSerializable<T>(value: T): T {
  return serializeValue(value) as T;
}

export function toPublicClientBuilder(builder: PublicBuilder): PublicBuilder {
  const {
    email: _email,
    shareToken: _shareToken,
    ...safeBuilder
  } = builder as PublicBuilder & {
    email?: string;
    shareToken?: string;
  };

  return toSerializable(safeBuilder) as PublicBuilder;
}

export function toPublicClientProjects(
  projects: PublicProject[],
): PublicProject[] {
  return toSerializable(
    projects.map((project) => {
      const { shareToken: _shareToken, ...safeProject } =
        project as PublicProject & { shareToken?: string };
      return safeProject;
    }),
  ) as PublicProject[];
}

export function toPublicClientVouches(vouches: PublicVouch[]): PublicVouch[] {
  return toSerializable(
    vouches.map((vouch) => {
      const { token: _token, ...safeVouch } = vouch as PublicVouch & {
        token?: string;
      };
      return safeVouch;
    }),
  ) as PublicVouch[];
}

// ── Visibility / token helpers ──────────────────────────────────────

export function isProjectVisible(project: PublicProject, token?: string) {
  if (project.privacy === "public") {
    return true;
  }
  return Boolean(token && project.shareToken === token);
}

export function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

export function isProfileShareToken(builder: PublicBuilder, token?: string) {
  return Boolean(
    token && builder.privacy === "link" && builder.shareToken === token,
  );
}

export function getProfileUrl(
  siteUrl: string,
  handle: string,
  includeToken?: string,
) {
  return `${siteUrl}/b/${handle}${
    includeToken ? `?token=${encodeURIComponent(includeToken)}` : ""
  }`;
}

export function getProfileJsonUrl(
  siteUrl: string,
  handle: string,
  includeToken?: string,
) {
  return `${siteUrl}/b/${handle}/json${
    includeToken ? `?token=${encodeURIComponent(includeToken)}` : ""
  }`;
}

// ── Lookup timeout ──────────────────────────────────────────────────

export async function withPublicLookupTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 5000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Public builder lookup timed out"));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

// ── Owner empty-state copy ──────────────────────────────────────────

/**
 * Builder-mode ghost CTAs shown only to the page owner when a section
 * has no content. External viewers see empty sections collapse entirely.
 */
export const SECTION_EMPTY_COPY: Partial<
  Record<ProofPageSection, { message: string; actionLabel: string }>
> = {
  projects: {
    message: "No projects yet.",
    actionLabel: "Add a project",
  },
  vouches: {
    message: "Your first vouch goes here.",
    actionLabel: "Share your vouch link",
  },
  metrics: {
    message: "No impact metrics yet.",
    actionLabel: "Add impact metrics",
  },
  "github-activity": {
    message: "No recent activity yet.",
    actionLabel: "Add evidence",
  },
};

// ── Content helpers ─────────────────────────────────────────────────

export function getContactLink(builder: PublicBuilder) {
  const links = builder.socialLinks;
  if (links?.linkedin) {
    return { href: links.linkedin, label: "Contact on LinkedIn" };
  }
  if (links?.website) {
    return { href: links.website, label: "Contact / collaborate" };
  }
  if (links?.github) {
    return { href: links.github, label: "View GitHub" };
  }
  if (links?.twitter) {
    return { href: links.twitter, label: "Contact on X" };
  }
  if (builder.projectUrl) {
    return { href: builder.projectUrl, label: "Open live work" };
  }
  return null;
}

export function getProofHighlights({
  builder,
  projects,
  workEntries,
  vouches,
  milestones,
}: {
  builder: PublicBuilder;
  projects: PublicProject[];
  workEntries: WorkEntry[];
  vouches: PublicVouch[];
  milestones: Milestone[];
}) {
  const highlights: Array<{ value: string; label: string; detail: string }> =
    [];
  const githubCommits =
    builder.githubStats?.recentCommits?.length ??
    builder.githubStats?.commitActivity?.reduce(
      (sum, count) => sum + count,
      0,
    ) ??
    0;
  const githubReleases = builder.githubStats?.releases?.length ?? 0;
  const evidenceEvents = workEntries.length + milestones.length;

  if (projects.length > 0) {
    highlights.push({
      value: projects.length.toString(),
      label: "Inspectable project",
      detail:
        "Live links, repos, screenshots, and project notes in one project trail.",
    });
  }

  if (evidenceEvents > 0) {
    highlights.push({
      value: evidenceEvents.toString(),
      label: "Dated evidence",
      detail: "Work logs and milestones show when progress happened.",
    });
  }

  if (githubCommits + githubReleases > 0) {
    highlights.push({
      value: (githubCommits + githubReleases).toString(),
      label: "GitHub signals",
      detail:
        "Recent commits and releases connect source activity to the page.",
    });
  }

  if (vouches.length > 0) {
    highlights.push({
      value: vouches.length.toString(),
      label: "Named vouch",
      detail: "People who saw the work can validate contribution and outcome.",
    });
  }

  if (builder.metricLabel && builder.metricValue) {
    highlights.push({
      value: builder.metricValue,
      label: builder.metricLabel,
      detail: "A concrete outcome is attached to the project page.",
    });
  }

  return highlights.slice(0, 4);
}
