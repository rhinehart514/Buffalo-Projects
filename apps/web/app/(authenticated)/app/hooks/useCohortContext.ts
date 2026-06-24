"use client";

import { useCallback, useEffect, useState } from "react";

import type { CohortContext } from "@/services/cohortContextService";

/**
 * useCohortContext — the SECOND loop's data read for the workspace home.
 *
 * The record is the daily home (useAppData); the cohort is a layer on top. This
 * hook fetches GET /api/cohort/me once for the signed-in builder and returns
 * their cohort context: membership (or null if un-cohorted), the cohort + room,
 * sessions, and the next session.
 *
 * Honest by default: a failed/absent fetch returns `context: null` with no
 * error surfaced to the page — the band falls back to the quiet "find your
 * cohort" invitation, never a broken section. Most builders are un-cohorted,
 * so the common path is `membership: null`.
 *
 * JSON has no Date type, so the service's Date fields arrive as ISO strings.
 * We revive them here so consumers can rely on the `CohortContext` type (e.g.
 * `nextSession.scheduledAt.getTime()`).
 */

interface UseCohortContextResult {
  context: CohortContext | null;
  loading: boolean;
  error: boolean;
}

function reviveDate(value: unknown): Date | undefined {
  if (!value) {
    return undefined;
  }
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

// Walk the raw JSON payload and revive the Date-typed fields the cohort
// surfaces actually read. Keeps the rest of the shape untouched.
function reviveContext(raw: CohortContext): CohortContext {
  const membership = raw.membership
    ? {
        ...raw.membership,
        appliedAt: reviveDate(raw.membership.appliedAt) ?? new Date(0),
        ...(raw.membership.matchedAt
          ? { matchedAt: reviveDate(raw.membership.matchedAt) }
          : {}),
      }
    : null;

  const cohort = raw.cohort
    ? {
        ...raw.cohort,
        createdAt: reviveDate(raw.cohort.createdAt) ?? new Date(0),
        ...(raw.cohort.startsAt
          ? { startsAt: reviveDate(raw.cohort.startsAt) }
          : {}),
      }
    : null;

  const members = raw.members.map((m) => ({
    ...m,
    appliedAt: reviveDate(m.appliedAt) ?? new Date(0),
    ...(m.matchedAt ? { matchedAt: reviveDate(m.matchedAt) } : {}),
  }));

  const reviveSession = <T extends { scheduledAt: Date }>(s: T): T => ({
    ...s,
    scheduledAt: reviveDate(s.scheduledAt) ?? new Date(0),
  });

  return {
    membership,
    cohort,
    members,
    sessions: raw.sessions.map(reviveSession),
    nextSession: raw.nextSession ? reviveSession(raw.nextSession) : null,
    identities: raw.identities,
  };
}

export function useCohortContext(): UseCohortContextResult {
  const [context, setContext] = useState<CohortContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        // Not signed in yet — no cohort to load, but not an error state.
        setContext(null);
        setLoading(false);
        return;
      }
      const res = await fetch("/api/cohort/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setError(true);
        setLoading(false);
        return;
      }
      const json = (await res.json()) as {
        ok?: boolean;
        data?: CohortContext;
      };
      if (json.ok && json.data) {
        setContext(reviveContext(json.data));
      }
      setLoading(false);
    } catch {
      // A failed cohort read never breaks the home — it just means no band.
      setError(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { context, loading, error };
}
