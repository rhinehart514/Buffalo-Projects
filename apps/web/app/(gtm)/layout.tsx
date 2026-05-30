import type { ReactNode } from "react";

/**
 * Severed GTM surface. This route group is intentionally disconnected from the
 * product: NO PublicNav, NO product header/footer chrome. It renders full-bleed
 * so a standalone go-to-market asset (e.g. /events) owns the whole viewport.
 *
 * It still nests under the root layout, so global providers (fonts, Firebase,
 * LazyMotion for framer-motion) are available — but none of the product's
 * navigation or marketing shell is injected here.
 */
export default function GtmLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">{children}</div>
  );
}
