export {
  toPublicClientBuilder,
  toPublicClientGithubActivity,
  toPublicClientProject,
  toPublicClientProjects,
  toPublicClientVouches,
  toPublicClientWorkEntries,
} from "@/composition/publicBuilderProjection";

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

// ── Content helpers ─────────────────────────────────────────────────

export function getContactLink(builder: {
  socialLinks?: {
    linkedin?: string;
    website?: string;
    github?: string;
    twitter?: string;
  };
  projectUrl?: string;
}) {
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
