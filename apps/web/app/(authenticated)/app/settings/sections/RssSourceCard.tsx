"use client";

import { Rss, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "../components/SettingsAtoms";

import { Badge, Button, Input } from "@/components/ui-next";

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
 * RSS / Atom feeds — a universal self-fill net. Add a feed (Substack, Ghost,
 * WordPress, Medium, any standard feed); new posts arrive as drafts you keep or
 * discard. Wired into Connections by `SourcesSection`.
 */
export function RssSourceCard() {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await authedFetch("/api/builder/sources/rss");
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as { feeds?: Feed[] };
      setFeeds(data.feeds ?? []);
    } catch {
      // Leave empty — the card renders its honest "no feeds yet" state.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addFeed = async () => {
    const feedUrl = url.trim();
    if (!feedUrl || adding) {
      return;
    }
    setAdding(true);
    try {
      const res = await authedFetch("/api/builder/sources/rss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedUrl }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? "Could not add feed");
        return;
      }
      setUrl("");
      toast.success("Feed added — new posts arrive as drafts");
      await load();
    } catch {
      toast.error("Could not add feed");
    } finally {
      setAdding(false);
    }
  };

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

  return (
    <SettingsRow>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="text-foreground-secondary">
            <Rss size={16} strokeWidth={1.7} />
          </span>
          <p className="text-[14px] font-medium text-foreground">RSS / Atom</p>
          <span className="text-[12px] text-foreground-secondary">
            Substack, Ghost, WordPress, Medium
          </span>
        </div>
        <p className="text-[13px] leading-relaxed text-foreground-secondary">
          Add a feed and new posts land as drafts you keep or discard. No login
          to the source, no OAuth — checked once a day.
        </p>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void addFeed();
          }}
        >
          <Input
            type="url"
            inputMode="url"
            value={url}
            placeholder="https://yourblog.com/feed"
            onChange={(e) => setUrl(e.target.value)}
            className="h-10 flex-1 px-3 py-0 text-[14px]"
            aria-label="Feed URL"
          />
          <Button
            type="submit"
            variant="secondary"
            size="md"
            disabled={adding || url.trim().length === 0}
          >
            {adding ? "Adding…" : "Add feed"}
          </Button>
        </form>

        {/* Honest empty / list states — no filler. */}
        {loaded && feeds.length === 0 ? (
          <p className="text-[12px] text-foreground-secondary">
            No feeds yet. Add one above to start drafting from your posts.
          </p>
        ) : (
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
                  drafts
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
        )}
      </div>
    </SettingsRow>
  );
}
