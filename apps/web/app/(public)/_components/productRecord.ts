// Buffalo Projects keeps a Buffalo Projects record of itself: a real builder
// page whose published milestones are the product's public pushes. The
// landing reads from it like any agent would — this module is the shared
// contract between the server fetch (page.tsx) and the proof strip rendered
// inline in HomeScreen. No "use client" here on purpose: server components
// must be able to import the literal values.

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
