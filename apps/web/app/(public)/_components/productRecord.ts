// Buffalo Projects keeps a Buffalo Projects record of itself: a real builder
// page whose published milestones are the product's public pushes. The
// landing reads from it like any agent would — this module is the shared
// contract between the server fetch (page.tsx) and the hero record card +
// proof strip rendered in HomeScreen. No "use client" here on purpose: server
// components must be able to import the literal values, and importing the
// RecordCard TYPES (erased at build) never drags its client runtime across.

import type {
  RecordCardProps,
  RecordEvidenceEntry,
} from "@/components/ui-next";

/** Handle of the product's own builder record (/b/buffalo-projects). */
export const PRODUCT_RECORD_HANDLE = "buffalo-projects";

/** One public push, derived from a published milestone on the record. */
export interface ProductPush {
  /** The milestone's `shipped` line. */
  title: string;
  /** First evidence link — where the shipped thing lives. */
  href: string;
  /** ISO timestamp of `publishedAt`. */
  shippedAtIso: string;
}

/**
 * The exact subset of RecordCard's real props the landing hero feeds. Tied to
 * the shipped component contract (a `Pick`, not a parallel shape) so the hero
 * renders the SAME object the public record and the hub render — never a mock.
 */
export type ProductRecordCard = Pick<
  RecordCardProps,
  | "variant"
  | "title"
  | "claim"
  | "skills"
  | "status"
  | "evidence"
  | "evidenceCount"
  | "lastShipped"
>;

/** "3d ago" / "just now" — relative day from an ISO timestamp. */
function relativeDay(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) {
    return "";
  }
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 3600) {
    return `${Math.max(1, Math.floor(s / 60))}m ago`;
  }
  if (s < 86400) {
    return `${Math.floor(s / 3600)}h ago`;
  }
  if (s < 604800) {
    return `${Math.floor(s / 86400)}d ago`;
  }
  return `${Math.floor(s / 604800)}w ago`;
}

// Honest fallback evidence for the pre-publish state (no public pushes yet).
// Every entry is a genuinely shipped, traceable capability of Buffalo Projects'
// own record (POSITIONING.md "Proven") — real work, never an invented metric or
// a fabricated milestone. The card gets richer automatically once real public
// pushes exist; this is the floor, not a placeholder.
const BASELINE_EVIDENCE: RecordEvidenceEntry[] = [
  {
    id: "mcp",
    kind: "release",
    title: "buffalo-projects-mcp",
    detail: "20+ read/write tools your AI co-pilot uses to fill the record.",
    provenance: "npm package",
  },
  {
    id: "json",
    kind: "link",
    title: "Agent-readable JSON twin",
    detail: "Every record has a machine-readable /b/[handle]/json endpoint.",
    provenance: "endpoint",
  },
  {
    id: "cli",
    kind: "commit",
    title: "buffalo CLI",
    detail: "Log work straight from the terminal; commits aggregate as one.",
    provenance: "CLI",
  },
];

/**
 * Shape the product's real record into the hero's featured RecordCard. Real
 * public pushes become the evidence when present; otherwise the honest shipped
 * baseline carries it. The title is the record's name, the claim is the
 * committed capability statement (POSITIONING.md), the status is neutral fact.
 */
export function buildProductRecordCard(
  pushes: ProductPush[],
): ProductRecordCard {
  const hasReal = pushes.length > 0;
  const evidence: RecordEvidenceEntry[] = hasReal
    ? pushes.slice(0, 4).map((p, i) => ({
        id: `push-${i}`,
        kind: "release" as const,
        title: p.title,
        date: relativeDay(p.shippedAtIso),
        provenance: "Published",
        href: p.href,
      }))
    : BASELINE_EVIDENCE;

  return {
    variant: "featured",
    title: "Buffalo Projects",
    claim:
      "A builder's work record that fills itself from their terminal, GitHub, and AI tools — real sources, on the record, readable by agents.",
    skills: ["Buffalo, NY", "Agent-readable", "Self-filling"],
    status: ["public", "live"],
    evidence,
    evidenceCount: hasReal ? pushes.length : BASELINE_EVIDENCE.length,
    ...(hasReal
      ? { lastShipped: `Shipped ${relativeDay(pushes[0]!.shippedAtIso)}` }
      : {}),
  };
}

/**
 * A faithful, trimmed preview of the record's machine-readable twin
 * (`/b/[handle]/json`), derived from the SAME `ProductRecordCard` the hero and
 * the record band render — so the agent band shows the same record as a card,
 * rendered the way an agent reads it. Key names mirror the real twin
 * (`handle` · `tags` · `interfaces.publicJson` · `interfaces.builderMcp` ·
 * `workLog[].title`); every value is real — never a fabricated count or vouch.
 */
export function buildProductTwinPreview(card: ProductRecordCard) {
  return {
    handle: PRODUCT_RECORD_HANDLE,
    tags: card.skills ?? [],
    interfaces: {
      publicJson: { url: `/b/${PRODUCT_RECORD_HANDLE}/json` },
      builderMcp: { package: "buffalo-projects-mcp" },
    },
    workLog: (card.evidence ?? []).slice(0, 3).map((e) => ({ title: e.title })),
  };
}

/** The shape rendered in the agent-readable band (a real twin excerpt). */
export type ProductTwinPreview = ReturnType<typeof buildProductTwinPreview>;
