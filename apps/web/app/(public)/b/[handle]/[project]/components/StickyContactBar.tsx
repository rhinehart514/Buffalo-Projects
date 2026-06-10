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

import { Button, CardMeta, Surface } from "@/components/ui-next";
import { Send } from "@/icons";
import { trackClick } from "@/lib/trackClick";

interface ContactLink {
  href: string;
  label: string;
}

interface StickyContactBarProps {
  contactLink: ContactLink | null;
  projectTitle: string;
  handle: string;
  projectId: string;
}

export function StickyContactBar({
  contactLink,
  projectTitle,
  handle,
  projectId,
}: StickyContactBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 480);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!contactLink || !visible) {
    return null;
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-16 lg:hidden">
      <Surface
        variant="glass"
        radius="lg"
        padding="sm"
        className="mx-auto flex max-w-md items-center gap-3"
        role="region"
        aria-label={`Sticky contact action for ${projectTitle}`}
      >
        <div className="min-w-0 flex-1">
          <CardMeta className="truncate">Seen enough? Reach out</CardMeta>
          <p className="mt-0.5 truncate text-[12px] text-foreground">
            {projectTitle}
          </p>
        </div>
        <Button asChild size="sm" className="shrink-0">
          <a
            href={contactLink.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackClick({
                type: "contact",
                handle,
                projectId,
                targetUrl: contactLink.href,
              })
            }
          >
            {contactLink.label}
            <Send aria-hidden />
          </a>
        </Button>
      </Surface>
    </div>
  );
}
