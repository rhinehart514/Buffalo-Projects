"use client";

import {
  ADMIN_HEAD_ROW_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TD_CLASS,
  ADMIN_TH_CLASS,
  ADMIN_TR_CLASS,
  AdminStatus,
  AdminToolbar,
  adminFace,
  formatTimestamp,
} from "../components/AdminAtoms";

import type { CohortInterestWire } from "./cohortTypes";

import { Face } from "@/components/ui/Face";
import { Tag } from "@/components/ui/Tag";
import { cn } from "@/lib/utils";

interface InterestsSectionProps {
  interests: CohortInterestWire[];
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

const STATE_LABEL: Record<CohortInterestWire["status"], string> = {
  active: "Signed up",
  pending: "Awaiting confirmation",
  unsubscribed: "Removed",
};

const SOURCE_LABEL: Record<CohortInterestWire["source"], string> = {
  open_cohorts_landing: "Website",
  map_search: "Map search",
  events_calendar: "Calendar",
  legacy_waitlist_endpoint: "Legacy endpoint",
  legacy_waitlist_migration: "Legacy migration",
  "469_franklin": "469 Franklin site",
};

export function InterestsSection({
  interests,
  loading,
  error,
  onRetry,
}: InterestsSectionProps) {
  const activeCount = interests.filter(
    (interest) => interest.status === "active",
  ).length;

  if (loading) {
    return <AdminStatus kind="loading">Loading cohort interest…</AdminStatus>;
  }
  if (error) {
    return (
      <AdminStatus kind="error" onRetry={onRetry}>
        {error}
      </AdminStatus>
    );
  }
  if (interests.length === 0) {
    return (
      <AdminStatus kind="empty">
        No one has registered interest yet.
      </AdminStatus>
    );
  }

  return (
    <div className="grid min-w-0 gap-2 font-sans">
      <AdminToolbar>
        {activeCount} signed up of {interests.length}
      </AdminToolbar>
      <div className="overflow-x-auto">
        <table className={cn(ADMIN_TABLE_CLASS, "min-w-max")}>
          <thead>
            <tr className={ADMIN_HEAD_ROW_CLASS}>
              <th className={ADMIN_TH_CLASS}>Name</th>
              <th className={ADMIN_TH_CLASS}>Email</th>
              <th className={ADMIN_TH_CLASS}>Cohorts</th>
              <th className={ADMIN_TH_CLASS}>Note</th>
              <th className={ADMIN_TH_CLASS}>Access</th>
              <th className={ADMIN_TH_CLASS}>Mode</th>
              <th className={ADMIN_TH_CLASS}>Availability</th>
              <th className={ADMIN_TH_CLASS}>Source</th>
              <th className={ADMIN_TH_CLASS}>State</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Created</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Updated</th>
            </tr>
          </thead>
          <tbody>
            {interests.map((interest) => {
              const removed = interest.status === "unsubscribed";
              return (
                <tr key={interest.id} className={ADMIN_TR_CLASS}>
                  <td className={cn(ADMIN_TD_CLASS, "font-medium text-ink")}>
                    {removed ? (
                      "Removed"
                    ) : (
                      <span className="flex items-center gap-2">
                        <Face
                          person={adminFace(interest.name || interest.email)}
                        />
                        {interest.name || "—"}
                      </span>
                    )}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-ink")}>
                    {removed ? "Removed" : interest.email}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                    {removed
                      ? "—"
                      : interest.groups
                          ?.map((group) =>
                            group === "startup"
                              ? "Startup people"
                              : "Business leaders",
                          )
                          .join(", ") || "Working room"}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "max-w-md text-ink-2")}>
                    {removed ? "—" : interest.exploration || "—"}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "max-w-md text-ink-2")}>
                    {removed ? "—" : interest.accessNeeds || "—"}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                    {removed
                      ? "—"
                      : interest.participation?.replace("_", " ") || "—"}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "max-w-xs text-ink-2")}>
                    {removed ? "—" : interest.availability?.join(", ") || "—"}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                    {SOURCE_LABEL[interest.source]}
                  </td>
                  <td className={ADMIN_TD_CLASS}>
                    <Tag
                      tone={interest.status === "active" ? "success" : "muted"}
                      size="sm"
                    >
                      {STATE_LABEL[interest.status]}
                    </Tag>
                  </td>
                  <td
                    className={cn(
                      ADMIN_TD_CLASS,
                      "whitespace-nowrap text-right text-ink-3",
                    )}
                  >
                    {formatTimestamp(interest.createdAt)}
                  </td>
                  <td
                    className={cn(
                      ADMIN_TD_CLASS,
                      "whitespace-nowrap text-right text-ink-3",
                    )}
                  >
                    {formatTimestamp(
                      removed ? interest.unsubscribedAt : interest.updatedAt,
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
