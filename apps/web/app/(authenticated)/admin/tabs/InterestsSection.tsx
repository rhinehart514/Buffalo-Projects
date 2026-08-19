"use client";

import { Inbox } from "lucide-react";

import { formatTimestamp } from "../components/AdminAtoms";

import type { CohortInterestWire } from "./cohortTypes";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

interface InterestsSectionProps {
  interests: CohortInterestWire[];
  loading: boolean;
  error: string | null;
}

const STATE_LABEL: Record<CohortInterestWire["status"], string> = {
  active: "Active",
  unsubscribed: "Removed",
};

const SOURCE_LABEL: Record<CohortInterestWire["source"], string> = {
  open_cohorts_landing: "Website",
  map_search: "Map search",
  events_calendar: "Calendar",
  legacy_waitlist_endpoint: "Legacy endpoint",
  legacy_waitlist_migration: "Legacy migration",
};

export function InterestsSection({
  interests,
  loading,
  error,
}: InterestsSectionProps) {
  const activeCount = interests.filter(
    (interest) => interest.status === "active",
  ).length;

  return (
    <div className="flex flex-col gap-4">
      <Card variant="default" padding="md" radius="lg">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Cohort interest</CardTitle>
          <span className="text-xs text-foreground-secondary">
            {activeCount} active
          </span>
        </CardHeader>
        <CardContent className="gap-3">
          <p className="max-w-3xl text-sm text-foreground-secondary">
            These records capture interest and availability. Dates and
            invitations are confirmed separately. We may email these people only
            about this event. They can remove themselves anytime. Do not use
            this list for marketing or referrals.
          </p>

          {loading ? (
            <p className="py-8 text-center text-sm text-foreground-secondary">
              Loading...
            </p>
          ) : error ? (
            <p className="py-8 text-center text-sm text-destructive">{error}</p>
          ) : interests.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Inbox
                size={32}
                strokeWidth={1.5}
                className="text-foreground-secondary"
                aria-hidden
              />
              <p className="text-sm text-foreground-secondary">
                No one has registered interest yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Note</th>
                    <th className="py-2 pr-4">Access</th>
                    <th className="py-2 pr-4">Mode</th>
                    <th className="py-2 pr-4">Availability</th>
                    <th className="py-2 pr-4">Source</th>
                    <th className="py-2 pr-4">State</th>
                    <th className="py-2 pr-4 text-right">Created</th>
                    <th className="py-2 pr-0 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {interests.map((interest) => (
                    <tr key={interest.id} className="border-t border-border/60">
                      <td className="py-3 pr-4 text-[13px] font-medium text-foreground">
                        {interest.status === "active"
                          ? interest.name || "—"
                          : "Removed"}
                      </td>
                      <td className="py-3 pr-4 text-[13px] font-medium text-foreground">
                        {interest.status === "active"
                          ? interest.email
                          : "Removed"}
                      </td>
                      <td className="max-w-md py-3 pr-4 text-[13px] text-foreground-secondary">
                        {interest.status === "active"
                          ? interest.exploration || "—"
                          : "—"}
                      </td>
                      <td className="max-w-md py-3 pr-4 text-[13px] text-foreground-secondary">
                        {interest.status === "active"
                          ? interest.accessNeeds || "—"
                          : "—"}
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                        {interest.status === "active"
                          ? interest.participation?.replace("_", " ") || "—"
                          : "—"}
                      </td>
                      <td className="max-w-xs py-3 pr-4 text-[12px] text-foreground-secondary">
                        {interest.status === "active"
                          ? interest.availability?.join(", ") || "—"
                          : "—"}
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                        {SOURCE_LABEL[interest.source]}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={
                            interest.status === "active"
                              ? "text-[12px] font-medium text-success"
                              : "text-[12px] text-foreground-secondary"
                          }
                        >
                          {STATE_LABEL[interest.status]}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right text-[12px] text-foreground-secondary">
                        {formatTimestamp(interest.createdAt)}
                      </td>
                      <td className="py-3 pr-0 text-right text-[12px] text-foreground-secondary">
                        {formatTimestamp(
                          interest.status === "unsubscribed"
                            ? interest.unsubscribedAt
                            : interest.updatedAt,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
