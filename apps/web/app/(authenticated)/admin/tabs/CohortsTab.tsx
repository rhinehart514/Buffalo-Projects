"use client";

import { useCallback, useEffect, useState } from "react";

import { ApplicantsSection } from "./ApplicantsSection";
import { CohortsSection } from "./CohortsSection";
import type {
  CohortWire,
  IdentityMap,
  MembershipWire,
  ProposedGroup,
} from "./cohortTypes";

import { Filter } from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { logger } from "@/utils/logger";

type CohortView = "applicants" | "cohorts";

interface ApplicantsData {
  applicants: MembershipWire[];
  proposed: ProposedGroup[];
  identities: IdentityMap;
}

export function CohortsTab() {
  const [view, setView] = useState<CohortView>("applicants");

  // Applicants view state
  const [applicantsData, setApplicantsData] = useState<ApplicantsData>({
    applicants: [],
    proposed: [],
    identities: {},
  });
  const [applicantsLoading, setApplicantsLoading] = useState(true);
  const [applicantsError, setApplicantsError] = useState<string | null>(null);

  // Cohorts view state
  const [cohorts, setCohorts] = useState<CohortWire[]>([]);
  const [cohortsLoading, setCohortsLoading] = useState(true);
  const [cohortsError, setCohortsError] = useState<string | null>(null);

  const loadApplicants = useCallback(async () => {
    setApplicantsLoading(true);
    setApplicantsError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setApplicantsError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/cohort/applicants", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: ApplicantsData;
      };
      setApplicantsData({
        applicants: json.data?.applicants ?? [],
        proposed: json.data?.proposed ?? [],
        identities: json.data?.identities ?? {},
      });
    } catch (err) {
      logger.error("Failed to load admin/cohort/applicants:", err);
      setApplicantsError("Failed to load applicants.");
    } finally {
      setApplicantsLoading(false);
    }
  }, []);

  const loadCohorts = useCallback(async () => {
    setCohortsLoading(true);
    setCohortsError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setCohortsError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/cohort", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as { ok: boolean; data?: CohortWire[] };
      setCohorts(json.data ?? []);
    } catch (err) {
      logger.error("Failed to load admin/cohort:", err);
      setCohortsError("Failed to load cohorts.");
    } finally {
      setCohortsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplicants();
    void loadCohorts();
  }, [loadApplicants, loadCohorts]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <Filter
          type="button"
          size="sm"
          tone="quiet"
          active={view === "applicants"}
          onClick={() => setView("applicants")}
        >
          Applicants
        </Filter>
        <Filter
          type="button"
          size="sm"
          tone="quiet"
          active={view === "cohorts"}
          onClick={() => setView("cohorts")}
        >
          Cohorts
        </Filter>
      </div>

      {view === "applicants" ? (
        <ApplicantsSection
          applicants={applicantsData.applicants}
          proposed={applicantsData.proposed}
          identities={applicantsData.identities}
          loading={applicantsLoading}
          error={applicantsError}
          onCreated={() => {
            // A new cohort consumed applicants — refresh both lists and
            // surface the result in the cohorts view.
            void loadApplicants();
            void loadCohorts();
            setView("cohorts");
          }}
        />
      ) : (
        <CohortsSection
          cohorts={cohorts}
          loading={cohortsLoading}
          error={cohortsError}
          onReload={() => void loadCohorts()}
        />
      )}
    </div>
  );
}
