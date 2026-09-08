"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./Manage.module.css";

import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, PageShell } from "@/components/ui/Surface";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

type ResourceType = "organization" | "space" | "cohort";

export interface ManagedResource {
  readonly type: ResourceType;
  readonly id: string;
  readonly slug: string | null;
  readonly name: string;
  readonly role: string;
  readonly lifecycle: string;
  readonly href: string;
  readonly permissions: readonly string[];
  readonly canManage: boolean;
}

interface ResourceResponse {
  readonly resources?: readonly ManagedResource[];
}

const typeLabels: Record<ResourceType, string> = {
  organization: "Organization",
  space: "Space",
  cohort: "Cohort",
};

interface ResourceCue {
  readonly detail: string;
  readonly action: string;
}

function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function resourceCue(resource: ManagedResource): ResourceCue {
  const label = typeLabels[resource.type];
  if (!resource.canManage) {
    return {
      detail: `${titleCase(resource.role)} access lets you enter this ${label} without operating authority.`,
      action: `Open ${label}`,
    };
  }

  if (resource.type === "organization") {
    if (resource.lifecycle === "active") {
      return {
        detail:
          "Live record. Review the authored facts before publishing a change.",
        action: "Review live record",
      };
    }
    if (resource.lifecycle === "inactive") {
      return {
        detail:
          "Inactive record. Review its authored facts and your current access.",
        action: "Review inactive record",
      };
    }
    if (resource.lifecycle === "closed") {
      return {
        detail: "Closed record. Review the retained facts and your access.",
        action: "Review closed record",
      };
    }
  }

  if (resource.type === "space") {
    if (resource.lifecycle === "draft") {
      if (resource.permissions.includes("confirm-operator")) {
        return {
          detail:
            "This draft names an Organization you steward as its operator. Confirm the relationship before managing it.",
          action: "Review operator request",
        };
      }
      return {
        detail: resource.permissions.includes("publish")
          ? "Private draft. Complete its publication checks."
          : "Private draft. Review the details available to your role.",
        action: "Continue draft",
      };
    }
    if (resource.lifecycle === "active") {
      return {
        detail: resource.permissions.includes("manage-requests")
          ? "Public Space is live. Review its access details and use requests."
          : "Public Space is live. Review its current details.",
        action: "Review live Space",
      };
    }
    if (resource.lifecycle === "paused") {
      return {
        detail: "Paused Space. Review its public state before reopening.",
        action: "Review paused Space",
      };
    }
    if (resource.lifecycle === "closed") {
      return {
        detail: "Closed Space. Review its retained record and access.",
        action: "Review closed Space",
      };
    }
  }

  if (resource.type === "cohort") {
    if (resource.lifecycle === "forming") {
      return {
        detail: resource.permissions.includes("manage-invitations")
          ? "Forming Cohort. Continue its shared context and invitations."
          : "Forming Cohort. Continue its shared context and meetings.",
        action: "Continue forming",
      };
    }
    if (resource.lifecycle === "active") {
      return {
        detail: "Active Cohort. Continue its meetings and shared context.",
        action: "Open Cohort room",
      };
    }
    if (resource.lifecycle === "paused") {
      return {
        detail: "Paused Cohort. Review its shared context before continuing.",
        action: "Review paused Cohort",
      };
    }
    if (resource.lifecycle === "closed") {
      return {
        detail: "Closed Cohort. Review its retained private record.",
        action: "Review closed Cohort",
      };
    }
  }

  return {
    detail: `${titleCase(resource.lifecycle)} ${label}. Review its current record and your access.`,
    action: `Open ${label}`,
  };
}

function ResourceRow({ resource }: { resource: ManagedResource }) {
  const label = typeLabels[resource.type];
  const cue = resourceCue(resource);
  return (
    <li className={styles["resourceRow"]}>
      <Link
        href={resource.href}
        className={`${styles["resourceLink"]} group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-tertiary">
            <span>{label}</span>
            <span aria-hidden="true">·</span>
            <span>{titleCase(resource.lifecycle)}</span>
            <span aria-hidden="true">·</span>
            <span>{titleCase(resource.role)}</span>
          </div>
          <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground group-hover:text-primary">
            {resource.name}
          </h3>
          <p className="mt-1 text-sm leading-6 text-foreground-secondary">
            {cue.detail}
          </p>
        </div>
        <span className="shrink-0 text-sm font-medium text-primary">
          {cue.action} →
        </span>
      </Link>
    </li>
  );
}

export function ManageReadyState({
  resources,
}: {
  resources: readonly ManagedResource[];
}) {
  const managed = resources.filter((resource) => resource.canManage);
  const participating = resources.filter((resource) => !resource.canManage);

  return (
    <PageShell
      className={styles["page"]}
      contentClassName={styles["overviewContent"]}
    >
      <header className={styles["overviewHeader"]}>
        <div>
          <p className="eyebrow-strong">Manage</p>
          <h1 className={styles["overviewTitle"]}>
            Your organizations and spaces
          </h1>
          <p className={styles["overviewIntro"]}>
            Keep public information useful, respond to requests, and bring your
            group back together.
          </p>
        </div>
        <ButtonLink
          render={<Link href="/manage/cohorts" />}
          variant="secondary"
        >
          Your Cohorts →
        </ButtonLink>
      </header>

      {managed.length > 0 ? (
        <section
          aria-labelledby="managed-heading"
          className={styles["managedSection"]}
        >
          <h2 id="managed-heading" className="sr-only">
            Managed by you
          </h2>
          {(["organization", "space", "cohort"] as const).map((type) => {
            const items = managed.filter((resource) => resource.type === type);
            if (!items.length) {
              return null;
            }
            const descriptions = {
              organization: {
                title: "Organizations",
                description: "What people should know about your organization.",
                task: "Edit information · Review public page",
              },
              space: {
                title: "Spaces",
                description:
                  "The places you operate and the people asking to use them.",
                task: "Review requests · Maintain access details",
              },
              cohort: {
                title: "Cohorts",
                description: "The groups you bring together to keep working.",
                task: "Arrange meetings · Invite participants",
              },
            };
            const section = descriptions[type];
            return (
              <div key={type} className={styles["resourceGroup"]}>
                <div className={styles["groupContext"]}>
                  <p className={styles["groupCount"]}>
                    {String(items.length).padStart(2, "0")}
                  </p>
                  <h3>{section.title}</h3>
                  <p>{section.description}</p>
                  <span>{section.task}</span>
                </div>
                <ul className={styles["resourceList"]}>
                  {items.map((resource) => (
                    <ResourceRow
                      key={`${resource.type}:${resource.id}`}
                      resource={resource}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ) : null}

      {participating.length > 0 ? (
        <section
          aria-labelledby="participating-heading"
          className={styles["participation"]}
        >
          <div>
            <p className="eyebrow-strong">Participating</p>
            <h2
              id="participating-heading"
              className="mt-3 text-2xl font-semibold"
            >
              Available to you
            </h2>
            <p className="mt-2 text-sm text-foreground-secondary">
              Return to your group or the places you can access.
            </p>
          </div>
          <ul className={styles["resourceList"]}>
            {participating.map((resource) => (
              <ResourceRow
                key={`${resource.type}:${resource.id}`}
                resource={resource}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {resources.length === 0 ? (
        <section className="mt-10">
          <EmptyState
            title="Nothing to manage yet"
            description="If you help run an organization, find its public record and request access. Approved resources will appear here."
            action={
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <ButtonLink render={<Link href="/organizations" />}>
                  Find your organization
                </ButtonLink>
                <ButtonLink render={<Link href="/" />} variant="link">
                  Return to the Map
                </ButtonLink>
              </div>
            }
          />
        </section>
      ) : null}

      <p className="mt-12 max-w-2xl text-xs leading-5 text-foreground-tertiary">
        Buffalo Projects provides the software and compiles public information.
        The Organization, Space, or Cohort keeps authority over its own work and
        decisions. Contact its owner or operator to change your access.
      </p>
    </PageShell>
  );
}

export function ManageScreen() {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const authLoading = useAuthStore((state) => state.loading);
  const [resources, setResources] = useState<readonly ManagedResource[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (authLoading || !initialized || !user) {
      return;
    }
    const controller = new AbortController();
    setState("loading");
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          setState("error");
          return;
        }
        const response = await fetch("/api/manage/resources", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("resource read failed");
        }
        const payload = (await response.json()) as ResourceResponse;
        setResources(payload.resources ?? []);
        setState("ready");
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        setState("error");
      }
    })();
    return () => controller.abort();
  }, [authLoading, initialized, user]);

  if (initialized && !authLoading && !user) {
    return (
      <PageShell contentClassName="max-w-reading font-sans">
        <PageHeader
          eyebrow="Management"
          title="Sign in to manage Organizations, Spaces, and Cohorts"
          description="Your private management list is available after you sign in. Public records remain open to everyone."
        />
        <section className="mt-10">
          <EmptyState
            title="Continue with your account"
            description="Sign in to use current grants, or create an account if you are taking stewardship for the first time."
            action={
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <ButtonLink render={<Link href="/signin?redirect=%2Fmanage" />}>
                  Sign in
                </ButtonLink>
                <ButtonLink
                  render={<Link href="/signup?redirect=%2Fmanage" />}
                  variant="link"
                >
                  Create an account
                </ButtonLink>
              </div>
            }
          />
        </section>
      </PageShell>
    );
  }

  if (authLoading || !initialized || state === "loading") {
    return (
      <PageShell contentClassName="max-w-reading font-sans" aria-busy="true">
        <PageHeader
          eyebrow="Management"
          title="Loading your access"
          description="The server checks your current grants before showing any resources."
        />
        <div role="status" className="grid gap-4 sm:grid-cols-2">
          <span className="sr-only">Loading resources…</span>
          {[0, 1].map((item) => (
            <Skeleton
              key={item}
              className="h-40 rounded-card border border-border"
            />
          ))}
        </div>
      </PageShell>
    );
  }

  if (state === "error") {
    return (
      <PageShell contentClassName="max-w-reading font-sans">
        <EmptyState
          variant="error"
          title="Could not load resource access"
          description="Nothing was changed. Try again, or return to the public Map."
          action={
            <Button onClick={() => window.location.reload()}>Retry</Button>
          }
        />
      </PageShell>
    );
  }

  return <ManageReadyState resources={resources} />;
}
