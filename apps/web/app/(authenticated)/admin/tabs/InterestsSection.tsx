"use client";

import { formatTimestamp } from "../components/AdminAtoms";

import type { CohortInterestWire } from "./cohortTypes";

import { InterestInvitation } from "@/cohorts/InterestInvitation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Inbox } from "@/icons";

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

  return (
    <div className="flex flex-col gap-4 font-sans">
      <Card variant="default" padding="md" radius="lg" aria-busy={loading}>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Cohort interest</CardTitle>
          <span className="text-xs text-foreground-secondary">
            {activeCount} signed up
          </span>
        </CardHeader>
        <CardContent className="gap-3">
          <p className="max-w-3xl text-sm text-foreground-secondary">
            These records capture interest and availability. Dates and
            invitations are confirmed separately. We may email these people only
            about these cohorts. They can remove themselves anytime. Do not use
            this list for marketing or referrals.
          </p>

          {loading ? (
            <p
              role="status"
              className="py-10 text-center text-sm text-foreground-secondary"
            >
              Loading cohort interest…
            </p>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              {onRetry ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onRetry}
                >
                  Try again
                </Button>
              ) : null}
            </div>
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
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-max text-left text-sm">
                <thead className="whitespace-nowrap">
                  <tr className="text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
                    <th className="py-2 pr-4">Placement</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Cohorts</th>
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
                      <td className="py-3 pr-4 align-top">
                        {interest.status === "active" ? (
                          <InterestInvitation email={interest.email} />
                        ) : (
                          "Confirm email first"
                        )}
                      </td>
                      <td className="py-3 pr-4 text-sm font-medium text-foreground">
                        {interest.status !== "unsubscribed"
                          ? interest.name || "—"
                          : "Removed"}
                      </td>
                      <td className="py-3 pr-4 text-sm font-medium text-foreground">
                        {interest.status !== "unsubscribed"
                          ? interest.email
                          : "Removed"}
                      </td>
                      <td className="py-3 pr-4 text-sm text-foreground-secondary">
                        {interest.status !== "unsubscribed"
                          ? interest.groups
                              ?.map((group) =>
                                group === "startup"
                                  ? "Startup people"
                                  : "Business leaders",
                              )
                              .join(", ") || "Working room"
                          : "—"}
                      </td>
                      <td className="max-w-md py-3 pr-4 text-sm text-foreground-secondary">
                        {interest.status !== "unsubscribed"
                          ? interest.exploration || "—"
                          : "—"}
                      </td>
                      <td className="max-w-md py-3 pr-4 text-sm text-foreground-secondary">
                        {interest.status !== "unsubscribed"
                          ? interest.accessNeeds || "—"
                          : "—"}
                      </td>
                      <td className="py-3 pr-4 text-xs text-foreground-secondary">
                        {interest.status !== "unsubscribed"
                          ? interest.participation?.replace("_", " ") || "—"
                          : "—"}
                      </td>
                      <td className="max-w-xs py-3 pr-4 text-xs text-foreground-secondary">
                        {interest.status !== "unsubscribed"
                          ? interest.availability?.join(", ") || "—"
                          : "—"}
                      </td>
                      <td className="py-3 pr-4 text-xs text-foreground-secondary">
                        {SOURCE_LABEL[interest.source]}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex">
                          <Badge
                            variant={
                              interest.status === "active"
                                ? "success"
                                : "secondary"
                            }
                            appearance="light"
                            size="sm"
                          >
                            {STATE_LABEL[interest.status]}
                          </Badge>
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right text-xs text-foreground-secondary">
                        {formatTimestamp(interest.createdAt)}
                      </td>
                      <td className="py-3 pr-0 text-right text-xs text-foreground-secondary">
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
