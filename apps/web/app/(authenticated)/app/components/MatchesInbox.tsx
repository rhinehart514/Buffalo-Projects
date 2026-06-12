"use client";

import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";

import {
  MatchCard,
  MaterialLayer,
  Skeleton,
  type Match,
} from "@/components/ui-next";

/**
 * The routing inbox — the hub's return stroke.
 *
 * Logging work is a deposit; this is what the record pays back. It reads the
 * builder's own matches from /api/targets (the deterministic, explainable
 * matcher over the real Buffalo opportunity corpus) and renders each as a
 * "why you qualify" card. Honest by construction: matches come from real
 * aggregated supply, the empty state is a single true line (owner surface),
 * and nothing here implies activity that isn't happening.
 */
export function MatchesInbox({ limit = 3 }: { limit?: number }) {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const token = await getAuth().currentUser?.getIdToken();
        if (!token) {
          if (!cancelled) {
            setMatches([]);
            setLoading(false);
          }
          return;
        }
        const res = await fetch(`/api/targets?limit=${limit}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setMatches([]);
            setLoading(false);
          }
          return;
        }
        const data = (await res.json()) as { matches?: Match[] };
        if (!cancelled) {
          setMatches(data.matches ?? []);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setMatches([]);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [limit]);

  if (loading) {
    return (
      <MaterialLayer tone="quiet" className="mt-2 rounded-shell p-5">
        <Skeleton variant="card" className="h-28" />
      </MaterialLayer>
    );
  }

  if (!matches || matches.length === 0) {
    return (
      <MaterialLayer tone="quiet" className="mt-2 rounded-shell p-5">
        <div className="flex items-center gap-2 text-[12px] text-foreground-secondary">
          <MapPin size={13} strokeWidth={1.7} />
          <span>
            No Buffalo opportunities match your record yet — log more of what
            you shipped and matches show up here.
          </span>
        </div>
      </MaterialLayer>
    );
  }

  return (
    <MaterialLayer tone="quiet" className="mt-2 rounded-shell p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">
          Matched in Buffalo
        </h2>
        <p className="text-[12px] text-foreground-secondary">
          Because of what you shipped
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {matches.map((match) => (
          <MatchCard key={match.opportunity.id} match={match} />
        ))}
      </div>
    </MaterialLayer>
  );
}
