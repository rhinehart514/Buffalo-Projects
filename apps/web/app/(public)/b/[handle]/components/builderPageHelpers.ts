import type { PublicBuilder, PublicProject, PublicVouch } from "./publicTypes";

import type { PROOF_PAGE_SECTIONS } from "@/constants/proofPageSections";

type ProofPageSection = (typeof PROOF_PAGE_SECTIONS)[number];

// ── Serialization ───────────────────────────────────────────────────

function serializeValue(value: unknown): unknown {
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

// ── Display-name formatting ─────────────────────────────────────────

/**
 * Formats a builder's stored name for display. The work record is the link
 * people send, so the heading must never read as a fake person.
 *
 * - A single all-lowercase token with no whitespace ("averyshiplog") is a
 *   handle-derived fallback, not a real name. Title-casing it ("Averyshiplog")
 *   manufactures a pseudo-person, so we render it verbatim as "@handle" —
 *   clearly an identifier, not a name someone typed.
 * - A real multi-word lowercase name ("jane doe") is Title-cased to "Jane Doe":
 *   people expect that, not "jane doe".
 * - Intentionally-cased names ("iOS Builder Inc", "Jane O'Connell") and names
 *   that already carry uppercase pass through untouched.
 */
export function formatDisplayName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return trimmed;
  }
  const alpha = trimmed.replace(/[^A-Za-z]/g, "");
  if (alpha.length === 0 || alpha !== alpha.toLowerCase()) {
    return trimmed;
  }
  // All-lowercase. A single token with no whitespace is handle-shaped — never
  // a name a human typed. Surface it as a handle instead of a faked name.
  if (!/\s/.test(trimmed)) {
    return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
  }
  // A real multi-word lowercase name — Title-case it.
  return trimmed.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase());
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

// Per-section eyebrow for the owner-only empty states. Without this every
// empty section rendered the same hardcoded "THE JOURNEY" label, so two empty
// sections read as a duplicate. Each section names itself instead.
export const SECTION_EMPTY_EYEBROW: Partial<Record<ProofPageSection, string>> =
  {
    projects: "Projects",
    vouches: "Witnessed work",
    metrics: "Impact",
    "github-activity": "Activity",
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
