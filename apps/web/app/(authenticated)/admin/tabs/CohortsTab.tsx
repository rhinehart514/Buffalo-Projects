"use client";

import { useCallback, useEffect, useState } from "react";

import type { CohortInterestWire } from "./cohortTypes";
import { InterestsSection } from "./InterestsSection";

import { getIdToken } from "@/services/http/getIdToken";
import { logger } from "@/utils/logger";

export function CohortsTab() {
  const [interests, setInterests] = useState<CohortInterestWire[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInterests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/cohort/interests", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: CohortInterestWire[];
      };
      setInterests(json.data ?? []);
    } catch (err) {
      logger.error("Failed to load admin/cohort/interests:", err);
      setError("Unable to load cohort interest. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInterests();
  }, [loadInterests]);

  return (
    <InterestsSection
      interests={interests}
      loading={loading}
      error={error}
      onRetry={() => void loadInterests()}
    />
  );
}
