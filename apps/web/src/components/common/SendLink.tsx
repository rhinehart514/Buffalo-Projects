"use client";

// Pass a job or an event to the person it's for. A phone opens its own share
// sheet; elsewhere the link is copied. The link carries `via=share`, so an
// arrival from it can be counted apart from other visits, with no personal
// data. Nothing is gated on it and nothing is asked in return.

import { useCallback, useState } from "react";

import { useClipboard } from "./useClipboard";

import { Button } from "@/components/ui/Button";
import { Check, Share2 } from "@/icons";
import AnalyticsService from "@/services/analyticsService";

export type SendLinkKind = "job" | "event" | "funding" | "list";

/** The page's address with `via=share`, keeping any query the page needs. */
export function sendLinkUrl(href: string): string {
  const url = new URL(href);
  url.hash = "";
  url.searchParams.delete("via");
  url.searchParams.set("via", "share");
  return url.toString();
}

/** A phone or tablet, where the system share sheet is the way people send. */
function prefersShareSheet(): boolean {
  return (
    typeof navigator.share === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

interface Props {
  /** Canonical page path, e.g. `/jobs/<slug>`. */
  path: string;
  /** What the recipient's message says above the link. */
  title: string;
  kind: SendLinkKind;
  /** The button's words. */
  label?: string;
  /** `link` sits quietly among a list page's head actions. */
  variant?: "secondary" | "link";
  className?: string;
}

export function SendLink({
  path,
  title,
  kind,
  label = "Send to someone",
  variant = "secondary",
  className,
}: Props) {
  const { copied, copy } = useClipboard();
  const [shared, setShared] = useState(false);

  const send = useCallback(async () => {
    const url = sendLinkUrl(new URL(path, window.location.origin).toString());
    const record = (method: "share_sheet" | "copy") =>
      AnalyticsService.track("share", {
        method,
        content_type: kind,
        // A public slug, never a query value.
        item_id: path.split("/").pop()?.slice(0, 100) ?? "",
      });
    if (prefersShareSheet()) {
      try {
        await navigator.share({ title, url });
        record("share_sheet");
        setShared(true);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }
    await copy(url);
    record("copy");
  }, [copy, kind, path, title]);

  const done = copied || shared;
  return (
    <Button
      variant={variant}
      size={variant === "link" ? "content" : "md"}
      className={className}
      onClick={() => void send()}
      aria-live="polite"
    >
      {done ? (
        <Check aria-hidden="true" className="mr-1.5 size-4" />
      ) : (
        <Share2 aria-hidden="true" className="mr-1.5 size-4" />
      )}
      {copied ? "Link copied" : shared ? "Sent" : label}
    </Button>
  );
}
