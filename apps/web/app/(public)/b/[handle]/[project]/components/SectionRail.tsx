"use client";

/**
 * SectionRail — fixed right-edge section dot rail.
 *
 * Linear / Stripe / Vercel docs pattern. A small column of dots tracks
 * which section is currently in view (via IntersectionObserver); clicking
 * a dot smooth-scrolls to that section. Labels appear on rail hover so
 * the chrome stays out of the way until a user wants it.
 *
 * Desktop-only (`hidden lg:flex`) — mobile gets the sticky contact bar
 * instead.
 */

import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

export interface RailSection {
  id: string;
  label: string;
}

interface SectionRailProps {
  sections: RailSection[];
}

export function SectionRail({ sections }: SectionRailProps) {
  const [activeId, setActiveId] = useState<string | null>(
    sections[0]?.id ?? null,
  );

  // Track the topmost intersecting section. We use a rootMargin that pulls
  // the viewport into a thin band ~30% from the top, so a section becomes
  // "active" right when its heading crosses that line — same feel as the
  // Stripe docs rail.
  useEffect(() => {
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        // Track all intersections in a single pass and pick the one closest
        // to the top of the band. Otherwise rapid scrolls flicker between
        // sections.
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-20% 0px -70% 0px",
        threshold: 0,
      },
    );

    const targets = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    for (const el of targets) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  const handleClick = (id: string) => {
    const el = document.getElementById(id);
    if (!el) {
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", `#${id}`);
  };

  const items = useMemo(() => sections, [sections]);

  if (items.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Section navigation"
      className="group/rail pointer-events-none fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 lg:flex"
    >
      <ul className="pointer-events-auto flex flex-col gap-1.5 rounded-full border border-glass-border bg-background/70 p-2 backdrop-blur-md transition-[padding,gap] duration-200 group-hover/rail:gap-1 group-hover/rail:p-3">
        {items.map((section) => {
          const isActive = section.id === activeId;
          return (
            <li key={section.id} className="flex">
              <button
                type="button"
                onClick={() => handleClick(section.id)}
                aria-label={`Jump to ${section.label}`}
                aria-current={isActive ? "true" : undefined}
                className="group/dot flex items-center gap-2 rounded-full px-1 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <span
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-200",
                    isActive
                      ? "w-5 bg-foreground"
                      : "w-1.5 bg-foreground-tertiary group-hover/dot:bg-foreground-secondary",
                  )}
                />
                <span
                  className={cn(
                    "hidden whitespace-nowrap text-[11px] font-medium tracking-tight transition-colors",
                    "group-hover/rail:inline",
                    isActive ? "text-foreground" : "text-foreground-secondary",
                  )}
                >
                  {section.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
