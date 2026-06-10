"use client";

import { Button } from "@/components/ui-next";
import { trackClick } from "@/lib/trackClick";

interface Props {
  contactLink: { href: string; label: string };
  handle: string;
  projectId: string;
}

/**
 * Tracked "Respond" CTA for a project's current ask. Lives in the hero aside
 * so the highest-value reviewer action sits above the fold; the click is
 * recorded as a contact event for the same analytics the old standalone ask
 * card emitted.
 */
export function AskRespondButton({ contactLink, handle, projectId }: Props) {
  return (
    <Button asChild size="sm" className="w-full">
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
        Respond
      </a>
    </Button>
  );
}
