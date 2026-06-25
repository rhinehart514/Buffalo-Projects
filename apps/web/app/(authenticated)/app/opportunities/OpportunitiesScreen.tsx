"use client";

/**
 * Opportunities — the Route inbox destination (Phase 3, BETA).
 *
 * The "pull" half of routing: the workspace pushes the single best match
 * ambiently; this destination holds the rest to browse, each rendered as a
 * MatchCard whose hero is "apply with your record". It wears a visible BETA
 * frame so thin supply + new matching read as "we're testing this", not a
 * broken promise.
 *
 * Gated on readiness:
 *   - Locked → the warm "keep shipping, routing unlocks when your record's
 *     ready" state. Never bad matches, never a meter.
 *   - Unlocked → only QUALIFYING matches (scarcity). An honest empty state
 *     nudges to ship rather than apologizing.
 */

import { Compass } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAppData } from "../hooks/useAppData";

import { Reveal, RevealItem } from "@/components/motion";
import {
  Button,
  EmptyState,
  MatchCard,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
  type Match,
} from "@/components/ui-next";
import { deriveRoutingReadiness, qualifyingMatches } from "@/lib/readiness";

function BetaFrame() {
  return (
    <Surface
      variant="panel"
      radius="lg"
      padding="md"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-dashed"
    >
      <span className="inline-flex items-center rounded-badge border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground">
        Beta
      </span>
      <p className="text-[12.5px] leading-5 text-foreground-secondary">
        Routing is new — Buffalo supply is still filling in and matches are
        improving. We surface only opportunities your record actually qualifies
        for, and we never send anything for you.
      </p>
    </Surface>
  );
}

export function OpportunitiesScreen() {
  const { viewState, builder, projects, workEntries } = useAppData();

  const [matches, setMatches] = useState<Match[] | null>(null);
  const [matchesLoading, setMatchesLoading] = useState(true);

  const routing =
    viewState === "ready" && builder
      ? deriveRoutingReadiness({ builder, projects, workEntries })
      : null;
  const unlocked = routing?.unlocked ?? false;
  const recordUrl = builder?.handle ? `/b/${builder.handle}` : null;

  useEffect(() => {
    if (!unlocked) {
      setMatchesLoading(false);
      return;
    }
    let cancelled = false;
    setMatchesLoading(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const token = await getAuth().currentUser?.getIdToken();
        if (!token) {
          if (!cancelled) {
            setMatches([]);
            setMatchesLoading(false);
          }
          return;
        }
        const res = await fetch("/api/opportunities?limit=24", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setMatches([]);
            setMatchesLoading(false);
          }
          return;
        }
        const data = (await res.json()) as { matches?: Match[] };
        if (!cancelled) {
          // Scarcity gate — only qualifying matches ever reach the surface.
          setMatches(qualifyingMatches(data.matches ?? []));
          setMatchesLoading(false);
        }
      } catch {
        if (!cancelled) {
          setMatches([]);
          setMatchesLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [unlocked]);

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[920px]">
        <Skeleton variant="card" className="h-[320px]" />
      </PageShell>
    );
  }

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[680px]">
        <EmptyState
          title="Start with one piece of work"
          description="Routing matches your record to Buffalo opportunities. Show something you shipped first."
          action={{ label: "Show your work", href: "/join" }}
        />
      </PageShell>
    );
  }

  return (
    <PageShell contentClassName="max-w-[920px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title="Opportunities"
        actions={
          <Button asChild variant="ghost">
            <Link href="/app">Your record</Link>
          </Button>
        }
      />

      <div className="mt-2 flex flex-col gap-6">
        <BetaFrame />

        {!unlocked ? (
          // Locked — warm recognition, never bad matches, never a meter.
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col items-start gap-3"
          >
            <Compass
              aria-hidden
              className="size-5 text-foreground-secondary"
              strokeWidth={1.7}
            />
            <p className="max-w-[460px] text-[14px] leading-relaxed text-foreground">
              {routing?.reason ??
                "Keep shipping — routing opens once your record's ready."}
            </p>
            <p className="max-w-[460px] text-[12.5px] leading-relaxed text-foreground-secondary">
              When it opens, we&apos;ll match your record to Buffalo grants,
              programs, and rooms — and you can apply as yourself, not a cold
              form.
            </p>
            <Button asChild variant="secondary" className="mt-1">
              <Link href="/app">Back to your record</Link>
            </Button>
          </Surface>
        ) : matchesLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton variant="card" className="h-56" />
            <Skeleton variant="card" className="h-56" />
          </div>
        ) : matches && matches.length > 0 ? (
          <Reveal whileInView className="grid gap-3 sm:grid-cols-2">
            {matches.map((match) => (
              <RevealItem key={match.opportunity.id}>
                <MatchCard match={match} recordUrl={recordUrl} />
              </RevealItem>
            ))}
          </Reveal>
        ) : (
          // Honest empty state — a nudge to ship, not an apology.
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col items-start gap-2"
          >
            <p className="text-[14px] leading-relaxed text-foreground">
              No qualifying Buffalo matches right now.
            </p>
            <p className="max-w-[460px] text-[12.5px] leading-relaxed text-foreground-secondary">
              Matches sharpen as your record grows — builders who shipped more
              of what a grant or program is looking for tend to match it. Keep
              logging real work and the right ones surface here.
            </p>
            <Button asChild variant="secondary" className="mt-1">
              <Link href="/app">Back to your record</Link>
            </Button>
          </Surface>
        )}
      </div>
    </PageShell>
  );
}
