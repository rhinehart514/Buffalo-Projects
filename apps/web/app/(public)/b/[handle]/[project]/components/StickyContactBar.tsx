"use client";

/**
 * StickyContactBar — mobile-only sticky bottom action.
 *
 * Keeps the highest-value action (contact the builder) reachable through
 * the entire scroll without dominating the desktop layout. Appears only
 * after the user has scrolled past the hero (~480px) so it doesn't fight
 * the hero's primary CTA. Hidden on `lg:` and up where the SectionRail
 * provides navigation instead.
 */

import { useEffect, useState } from "react";

import { Send } from "@/icons";
import { cn } from "@/lib/utils";

interface ContactLink {
  href: string;
  label: string;
}

interface StickyContactBarProps {
  contactLink: ContactLink | null;
  projectTitle: string;
}

export function StickyContactBar({
  contactLink,
  projectTitle,
}: StickyContactBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 480);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!contactLink) {
    return null;
  }

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 px-4 pb-4 transition-transform duration-200 lg:hidden",
        visible ? "translate-y-0" : "translate-y-full",
      )}
      aria-hidden={!visible}
    >
      <div
        className="mx-auto flex max-w-md items-center gap-3 rounded-full border border-glass-border bg-background/95 px-4 py-2.5 shadow-2xl backdrop-blur"
        role="region"
        aria-label={`Sticky contact action for ${projectTitle}`}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
            Inspect & reach out
          </p>
          <p className="mt-0.5 truncate text-[12px] text-foreground">
            {projectTitle}
          </p>
        </div>
        <a
          href={contactLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-4 text-[12px] font-semibold text-background"
        >
          {contactLink.label}
          <Send aria-hidden className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
