"use client";

import { ChevronDown, Rss, Trash2 } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "../components/SettingsAtoms";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface Feed {
  id: string;
  feedUrl: string;
  title: string | null;
}

async function authedFetch(input: string, init?: RequestInit) {
  const { getAuth } = await import("firebase/auth");
  const token = await getAuth().currentUser?.getIdToken();
  if (!token) {
    throw new Error("Sign in required");
  }
  return fetch(input, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
}

/**
 * Compatibility control for owners with saved RSS/Atom feeds. Automatic feed
 * polling and new feed setup are paused; saved feeds remain removable.
 */
export function RssSourceCard({
  collapsible = false,
}: {
  /** Render as a compact, expand-on-demand row inside Connections. */
  collapsible?: boolean;
} = {}) {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(!collapsible);
  const bodyId = useId();

  const load = useCallback(async () => {
    try {
      const res = await authedFetch("/api/builder/sources/rss");
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as { feeds?: Feed[] };
      setFeeds(data.feeds ?? []);
    } catch {
      // Leave empty; no compatibility control is shown without saved state.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const removeFeed = async (id: string) => {
    try {
      const res = await authedFetch(
        `/api/builder/sources/rss?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        toast.error("Could not remove feed");
        return;
      }
      setFeeds((prev) => prev.filter((f) => f.id !== id));
    } catch {
      toast.error("Could not remove feed");
    }
  };

  const header = (
    <div className="flex min-w-0 items-center gap-2">
      <span className="text-foreground-secondary">
        <Rss size={16} strokeWidth={1.7} />
      </span>
      <p className="text-[14px] font-medium text-foreground">RSS / Atom</p>
      <span className="truncate text-[12px] text-foreground-secondary">
        {feeds.length} saved
      </span>
    </div>
  );

  if (!loaded || feeds.length === 0) {
    return null;
  }

  return (
    <SettingsRow>
      <div className="flex flex-col gap-3">
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((v) => !v)}
            className="-mx-1 flex items-center justify-between gap-3 rounded-control px-1 py-0.5 text-left transition-colors hover:bg-foreground/[0.03]"
          >
            {header}
            <span className="flex items-center gap-2">
              <Badge variant="secondary" appearance="light" size="sm">
                Import paused
              </Badge>
              <ChevronDown
                size={16}
                strokeWidth={1.7}
                className={cn(
                  "shrink-0 text-foreground-secondary transition-transform",
                  open && "rotate-180",
                )}
              />
            </span>
          </button>
        ) : (
          header
        )}

        <div id={bodyId} hidden={!open} className="flex flex-col gap-3">
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Automatic RSS imports are paused. Saved feeds remain listed so you
            can remove them safely.
          </p>
          <ul className="flex flex-col gap-1.5">
            {feeds.map((feed) => (
              <li
                key={feed.id}
                className="flex items-center gap-2 rounded-control border border-border bg-background px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-foreground">
                    {feed.title ?? feed.feedUrl}
                  </p>
                  {feed.title && (
                    <p className="truncate font-mono text-[11px] text-foreground-secondary">
                      {feed.feedUrl}
                    </p>
                  )}
                </div>
                <Badge variant="secondary" appearance="light" size="sm">
                  saved
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${feed.feedUrl}`}
                  onClick={() => void removeFeed(feed.id)}
                >
                  <Trash2 size={14} strokeWidth={1.6} />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </SettingsRow>
  );
}
