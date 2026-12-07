"use client";

import { useEffect, useRef } from "react";

import { ADMIN_GROUPS, adminHref, type AdminPlace } from "../sections";

import { Link } from "@/components/common/Link";
import { cn } from "@/lib/utils";

/**
 * Admin's sections, grouped, down the left from 1280px; one line that
 * scrolls sideways below that. Each is a link, so a section can be sent.
 */
export function AdminNav({ current }: { current: AdminPlace }) {
  const strip = useRef<HTMLElement>(null);

  // Below 1280px the sections are one line that scrolls sideways: bring the
  // open one into view so a phone never opens on a strip that hides it.
  useEffect(() => {
    const nav = strip.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) {
      return;
    }
    nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [current]);

  return (
    <nav
      ref={strip}
      aria-label="Admin sections"
      className="relative mb-6 overflow-x-auto scrollbar-hide xl:sticky xl:top-(--page-top) xl:mb-0 xl:w-48 xl:shrink-0 xl:overflow-visible"
    >
      <div className="flex w-max gap-1 xl:w-auto xl:flex-col xl:gap-5">
        {ADMIN_GROUPS.map((group) => (
          <div key={group.label} className="contents xl:block">
            <p className="hidden px-2 pb-1 text-meta text-ink-3 xl:block">
              {group.label}
            </p>
            <ul className="contents xl:flex xl:flex-col xl:gap-0.5">
              {group.sections.map((section) => {
                const active = section.key === current;
                return (
                  <li key={section.key} className="flex">
                    <Link
                      href={adminHref(section.key)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-8 w-full items-center whitespace-nowrap rounded-control px-2 text-control font-medium text-ink-2 transition-colors",
                        "hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-live",
                        active && "bg-hover text-ink",
                      )}
                    >
                      {section.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
