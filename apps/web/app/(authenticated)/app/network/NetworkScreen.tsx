"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";

interface FollowSummary {
  builderUid: string;
  builderHandle: string;
  followerHandle?: string | null;
  createdAt: string;
}

interface BuilderSnapshot {
  handle: string;
  name: string;
  oneLiner?: string;
  avatarUrl?: string;
  lastShipped?: {
    shipped: string;
    publishedAt?: string;
  };
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

export function NetworkScreen() {
  const [loading, setLoading] = useState(true);
  const [follows, setFollows] = useState<FollowSummary[]>([]);
  const [builders, setBuilders] = useState<Map<string, BuilderSnapshot>>(
    new Map(),
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setFollows([]);
        return;
      }
      const res = await fetch("/api/builder/me/follows", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setFollows([]);
        return;
      }
      const data = (await res.json()) as { follows: FollowSummary[] };
      setFollows(data.follows ?? []);

      // Batch-fetch builder snapshots + latest milestone for each.
      const top = (data.follows ?? []).slice(0, 60);
      const snapshots = await Promise.all(
        top.map(async (f) => {
          try {
            const [bRes, mRes] = await Promise.all([
              fetch(`/api/builders/${encodeURIComponent(f.builderHandle)}`),
              fetch(
                `/api/builders/${encodeURIComponent(f.builderHandle)}/milestones?limit=1`,
              ).catch(() => null),
            ]);
            if (!bRes.ok) {
              return null;
            }
            const bData = (await bRes.json()) as {
              builder?: {
                handle: string;
                name?: string;
                oneLiner?: string;
                avatarUrl?: string;
              };
            };
            const builder = bData.builder;
            if (!builder) {
              return null;
            }
            let lastShipped: BuilderSnapshot["lastShipped"];
            if (mRes && mRes.ok) {
              const mData = (await mRes.json()) as {
                milestones?: {
                  shipped?: string;
                  publishedAt?: string;
                }[];
              };
              const top = mData.milestones?.[0];
              if (top?.shipped) {
                lastShipped = {
                  shipped: top.shipped,
                  publishedAt: top.publishedAt,
                };
              }
            }
            return {
              handle: builder.handle,
              name: builder.name || builder.handle,
              oneLiner: builder.oneLiner,
              avatarUrl: builder.avatarUrl,
              lastShipped,
            } as BuilderSnapshot;
          } catch {
            return null;
          }
        }),
      );
      const map = new Map<string, BuilderSnapshot>();
      for (const s of snapshots) {
        if (s) {
          map.set(s.handle, s);
        }
      }
      setBuilders(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PageShell contentClassName="max-w-[1000px] pb-24">
      <PageHeader
        eyebrow="Network"
        title="Builders you follow"
        description="When they ship a milestone, you get an email. Free, agent-readable underneath — your follows live on Buffalo, not in a private list."
      />

      <div className="mt-10">
        {loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full rounded-card" />
            <Skeleton className="h-20 w-full rounded-card" />
            <Skeleton className="h-20 w-full rounded-card" />
          </div>
        ) : follows.length === 0 ? (
          <EmptyState
            title="No follows yet."
            description="Open a builder's proof page and tap Follow. You'll be notified when they ship next."
            action={{ label: "Find someone on Discover", href: "/discover" }}
          />
        ) : (
          <Surface
            variant="panel"
            radius="lg"
            padding="none"
            className="grid gap-px overflow-hidden bg-border"
          >
            {follows.map((f) => {
              const snap = builders.get(f.builderHandle);
              return (
                <FollowedRow
                  key={f.builderUid}
                  handle={f.builderHandle}
                  followedAt={f.createdAt}
                  snapshot={snap}
                />
              );
            })}
          </Surface>
        )}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild size="sm" variant="secondary">
          <Link href="/mentors">How vouches work</Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link href="/agents">Agent guide</Link>
        </Button>
      </div>
    </PageShell>
  );
}

function FollowedRow({
  handle,
  followedAt,
  snapshot,
}: {
  handle: string;
  followedAt: string;
  snapshot: BuilderSnapshot | undefined;
}) {
  const name = snapshot?.name || handle;
  const oneLiner = snapshot?.oneLiner;
  const ship = snapshot?.lastShipped;
  const shipDate = ship?.publishedAt ? new Date(ship.publishedAt) : undefined;
  const sinceFollow = new Date(followedAt);

  return (
    <Link
      href={`/b/${handle}`}
      className="group flex flex-col gap-3 bg-card p-5 transition-colors hover:bg-muted/45 md:flex-row md:items-start md:gap-6 md:p-6"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-[16px] font-semibold leading-[1.2] tracking-normal text-foreground transition-colors group-hover:text-foreground/80">
            {name}
          </h3>
          <span className="font-mono text-[11px] text-foreground-tertiary">
            @{handle}
          </span>
          {!Number.isNaN(sinceFollow.getTime()) ? (
            <span className="font-mono text-[11px] text-foreground-tertiary">
              · followed{" "}
              {sinceFollow.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </span>
          ) : null}
        </div>
        {oneLiner ? (
          <p className="mt-1.5 text-[13.5px] leading-[1.55] text-foreground-secondary">
            {oneLiner}
          </p>
        ) : null}
        {ship ? (
          <p className="mt-3 max-w-[68ch] text-[13.5px] leading-[1.55] text-foreground/85">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-foreground-tertiary">
              Last shipped
              {shipDate
                ? ` · ${shipDate.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}`
                : ""}
            </span>
            <br />
            {ship.shipped.length > 240
              ? `${ship.shipped.slice(0, 237)}…`
              : ship.shipped}
          </p>
        ) : (
          <p className="mt-3 font-mono text-[11.5px] text-foreground-tertiary">
            No published milestones yet.
          </p>
        )}
      </div>
      <span className="text-[12px] text-foreground-secondary transition-colors group-hover:text-foreground">
        Open profile →
      </span>
    </Link>
  );
}
