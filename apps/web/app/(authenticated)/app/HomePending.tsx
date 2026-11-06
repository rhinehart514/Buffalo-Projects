"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import styles from "./HomePending.module.css";
import {
  homePendingApi,
  waitingOnBuilder,
  waitingOnOrganization,
  type HomePendingApi,
} from "./homePendingApi";

import { Button } from "@/components/ui/Button";
import type { ManagedResource } from "@/components/workspace/ManagedResources";
import type { BriefMatch } from "@/organizations/briefMatchContract";
import type { ProjectEngagement } from "@/projectEngagements/contracts";
import type { ProjectWorkProject } from "@/queries/projectWorkContract";
import { type OwnerVouchLink } from "@/vouches/contracts";
import { isOpenLink } from "@/vouches/tokenProjection";

const EMPTY_ORGANIZATIONS: readonly ManagedResource[] = [];

type ReadState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: readonly T[] };

function usePendingRead<T>(read: () => Promise<readonly T[]>, enabled = true) {
  const [state, setState] = useState<ReadState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    if (!enabled) {
      return;
    }
    void read()
      .then((items) => {
        if (live) {
          setState({ status: "ready", items });
        }
      })
      .catch(() => {
        if (live) {
          setState({ status: "error" });
        }
      });
    return () => {
      live = false;
    };
  }, [read, attempt, enabled]);
  return { state, retry: () => setAttempt((value) => value + 1) };
}

function ReadFailure({
  label,
  onRetry,
}: {
  label: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert">
      <p>{label} couldn’t load.</p>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Try {label.toLowerCase()} again
      </Button>
    </div>
  );
}

export function HomePending({
  projects,
  api = homePendingApi,
  nowMs = Date.now(),
  projectsUnavailable = false,
  onRetryProjects,
  organizations = EMPTY_ORGANIZATIONS,
  organizationsStatus = "ready",
  onRetryOrganizations,
  emailVerified = true,
  builderAvailable = true,
}: {
  projects: readonly ProjectWorkProject[];
  api?: HomePendingApi;
  nowMs?: number;
  projectsUnavailable?: boolean;
  onRetryProjects?: () => void;
  organizations?: readonly ManagedResource[];
  organizationsStatus?: "loading" | "ready" | "error";
  onRetryOrganizations?: () => void;
  emailVerified?: boolean;
  builderAvailable?: boolean;
}) {
  const engagementRead = useCallback(
    () =>
      projectsUnavailable
        ? Promise.reject(new Error("Projects unavailable"))
        : api.listEngagements(projects),
    [api, projects, projectsUnavailable],
  );
  const engagements = usePendingRead<ProjectEngagement>(
    engagementRead,
    builderAvailable,
  );
  const organizationRead = useCallback(
    () =>
      organizationsStatus === "error"
        ? Promise.reject(new Error("Organization access unavailable"))
        : api.listOrganizationEngagements(organizations),
    [api, organizations, organizationsStatus],
  );
  const organizationEngagements = usePendingRead<ProjectEngagement>(
    organizationRead,
    emailVerified && organizationsStatus !== "loading",
  );
  const organizationDecisions =
    organizationEngagements.state.status === "ready"
      ? organizationEngagements.state.items.filter((item) =>
          waitingOnOrganization(item),
        )
      : [];
  const vouches = usePendingRead<OwnerVouchLink>(
    api.listVouchLinks,
    builderAvailable,
  );
  const briefs = usePendingRead<BriefMatch>(api.listBriefs, builderAvailable);
  const decisions =
    engagements.state.status === "ready"
      ? engagements.state.items.filter((item) => waitingOnBuilder(item))
      : [];
  const requests =
    vouches.state.status === "ready"
      ? vouches.state.items.filter((item) => isOpenLink(item, nowMs))
      : [];
  return (
    <div className={styles["homePending"]}>
      <section aria-labelledby="waiting-heading">
        <h2 id="waiting-heading">Waiting on you</h2>
        {builderAvailable && (
          <>
            <h3>Engagement decisions</h3>
            {engagements.state.status === "loading" ? (
              <p role="status">Loading engagement decisions…</p>
            ) : engagements.state.status === "error" ? (
              <ReadFailure
                label="Engagement decisions"
                onRetry={
                  projectsUnavailable && onRetryProjects
                    ? onRetryProjects
                    : engagements.retry
                }
              />
            ) : decisions.length === 0 ? (
              <p>No proposals or requested changes waiting for your reply.</p>
            ) : (
              <ul>
                {decisions.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/app/${encodeURIComponent(item.projectId)}?section=organizations`}
                    >
                      <strong>
                        {item.organizationName} · {item.projectTitle}
                      </strong>
                      <span>
                        {waitingOnBuilder(item)}. Review in Organizations.
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <h3>Your organization decisions</h3>
        {!emailVerified ? (
          <p>
            <Link href="/app/settings">Verify your email</Link> to review
            organization decisions.
          </p>
        ) : organizationEngagements.state.status === "loading" ? (
          <p role="status">Loading your organization decisions…</p>
        ) : organizationEngagements.state.status === "error" ? (
          <ReadFailure
            label="Organization decisions"
            onRetry={
              organizationsStatus === "error" && onRetryOrganizations
                ? onRetryOrganizations
                : organizationEngagements.retry
            }
          />
        ) : organizationDecisions.length === 0 ? (
          <p>No organization proposals or deliveries waiting for your reply.</p>
        ) : (
          <ul>
            {organizationDecisions.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/manage/organizations/${encodeURIComponent(item.organizationId)}?section=Projects`}
                >
                  <strong>
                    {item.organizationName} · {item.projectTitle}
                  </strong>
                  <span>
                    {waitingOnOrganization(item)}. Review as the organization.
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {builderAvailable && (
          <>
            <h3>Vouch requests waiting on a witness</h3>
            <p>
              Links you created that haven’t been answered. Requests someone
              sends you open from their shared link.
            </p>
            {vouches.state.status === "loading" ? (
              <p role="status">Loading your vouch requests…</p>
            ) : vouches.state.status === "error" ? (
              <ReadFailure label="Vouch requests" onRetry={vouches.retry} />
            ) : requests.length === 0 ? (
              <p>No open vouch requests.</p>
            ) : (
              <ul>
                {requests.map((item) => (
                  <li key={item.id}>
                    <Link href="/app/profile/vouches">
                      <strong>
                        {projects.find(
                          (project) => project.id === item.projectId,
                        )?.title ??
                          (item.projectId
                            ? "Project unavailable"
                            : "Your profile")}
                      </strong>
                      <span>
                        {item.note || "Waiting for someone who saw this work."}{" "}
                        Copy or turn off the link in Your vouches.
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/app/profile/vouches" className={styles["more"]}>
              Manage your vouches
            </Link>
          </>
        )}
      </section>
      {builderAvailable && (
        <section aria-labelledby="home-briefs-heading">
          <h2 id="home-briefs-heading">Project briefs for you</h2>
          <p>
            Organizations asking for work related to your projects and
            introduction.
          </p>
          {briefs.state.status === "loading" ? (
            <p role="status">Loading project briefs…</p>
          ) : briefs.state.status === "error" ? (
            <ReadFailure label="Project briefs" onRetry={briefs.retry} />
          ) : briefs.state.items.length === 0 ? (
            <p>
              No matching briefs yet. Add what you’re building to a project, or{" "}
              <Link href="/organizations">browse organizations</Link>.
            </p>
          ) : (
            <ul>
              {briefs.state.items.map((item) => (
                <li key={`${item.organizationId}:${item.offeringId}`}>
                  <Link href={item.path}>
                    <strong>{item.title}</strong>
                    <span>{item.organizationName}</span>
                  </Link>
                  <p>{item.description}</p>
                  {item.shownSkill ? (
                    <p>
                      The brief names {item.shownSkill.label}: “
                      {item.shownSkill.briefQuote}” Your work says: “
                      {item.shownSkill.workLine}”
                    </p>
                  ) : (
                    <p>
                      Shares “{item.because.join(", ")}” with{" "}
                      {item.projectTitle}.
                    </p>
                  )}
                  <Link href={item.path} className={styles["more"]}>
                    Read brief
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
