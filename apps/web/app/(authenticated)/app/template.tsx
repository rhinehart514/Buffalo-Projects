"use client";

import { m, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { EASE } from "@/lib/animations";

// Second path segment that is a product SECTION, not a project id. Everything
// else under /app/<x> is a project detail page (which owns its own two-column
// scroll); these sections scroll as a single column inside the content slot.
const SECTIONS = new Set(["settings", "opportunities", "projects"]);

/**
 * Page-transition motion for the interior workspace.
 *
 * template.tsx (unlike layout.tsx) re-mounts on every navigation, so this is the
 * seam that animates the CONTENT while WorkspaceShell (in layout.tsx) stays put.
 * A quiet fade + short rise on enter — settle, never loop — on the house
 * EASE.out curve. Reduced motion → instant.
 *
 * It also owns the scroll model so no page has to: the project detail page fills
 * and lets its center + record columns scroll independently; every other page
 * (home, settings, opportunities) scrolls as one column here.
 */
export default function AppTemplate({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const seg = pathname.split("/")[2];
  const isProjectDetail = Boolean(seg) && !SECTIONS.has(seg ?? "");

  return (
    <m.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE.out }}
      className={
        isProjectDetail
          ? "flex min-h-0 flex-1 flex-col"
          : "min-h-0 flex-1 overflow-y-auto"
      }
    >
      {children}
    </m.div>
  );
}
