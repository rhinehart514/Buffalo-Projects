"use client";

import { useCallback, useEffect, useState } from "react";

import s from "../components/Settings.module.css";
import { SourceRow } from "../components/SourceRow";

import { sourceFetch } from "./sourceFetch";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Trash2 } from "@/icons";
import { cn } from "@/lib/utils";

interface Feed {
  id: string;
  feedUrl: string;
  title: string | null;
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

  const load = useCallback(async () => {
    try {
      const res = await sourceFetch("/api/builder/sources/rss");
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
      const res = await sourceFetch(
        `/api/builder/sources/rss?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        say({
          look: "toast",
          tone: "failed",
          text: "Could not remove feed",
          irreversible: true,
        });
        return;
      }
      setFeeds((prev) => prev.filter((f) => f.id !== id));
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Could not remove feed",
        irreversible: true,
      });
    }
  };

  if (!loaded || feeds.length === 0) {
    return null;
  }

  return (
    <SourceRow
      name="RSS / Atom"
      detail={`${feeds.length} saved`}
      status={{ word: "Import paused" }}
      says="Feed imports are paused. Saved feeds stay listed so you can remove them."
      collapsible={collapsible}
    >
      <ul className="flex flex-col">
        {feeds.map((feed) => (
          <li key={feed.id} className={s["bodyRow"]}>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate", s["name"])}>
                {feed.title ?? feed.feedUrl}
              </p>
              {feed.title ? (
                <p className={cn("truncate", s["note"])}>{feed.feedUrl}</p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove ${feed.feedUrl}`}
              onClick={() => void removeFeed(feed.id)}
            >
              <Trash2 size={14} strokeWidth={1.6} />
            </Button>
          </li>
        ))}
      </ul>
    </SourceRow>
  );
}
