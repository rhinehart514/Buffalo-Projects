"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import styles from "./Manage.module.css";

import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
} from "@/components/ui";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

type ResourceType = "organization" | "space" | "cohort";

interface ManagedResource {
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

function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function ResourceCard({ resource }: { resource: ManagedResource }) {
  const label = typeLabels[resource.type];
  const permissions = resource.permissions
    .slice(0, 3)
    .map(titleCase)
    .join(" · ");
  return (
    <li>
      <Card
        variant="panel"
        padding="none"
        className={`${styles["resourceCard"]} overflow-hidden`}
      >
        <Link
          href={resource.href}
          className="group flex h-full min-h-40 flex-col justify-between p-5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/50 focus-visible:ring-inset"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow-strong">{label}</span>
              <span className="rounded-full border border-border px-2 py-1 text-[11px] font-medium text-foreground-secondary">
                {titleCase(resource.role)}
              </span>
            </div>
            <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground group-hover:text-success">
              {resource.name}
            </h3>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3 text-xs text-foreground-secondary">
            <span>
              {titleCase(resource.lifecycle)}
              {permissions ? ` · ${permissions}` : ""}
            </span>
            <span className="font-medium text-success">Open →</span>
          </div>
        </Link>
      </Card>
    </li>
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

  const managed = useMemo(
    () => resources.filter((resource) => resource.canManage),
    [resources],
  );
  const participating = useMemo(
    () => resources.filter((resource) => !resource.canManage),
    [resources],
  );

  if (authLoading || !initialized || state === "loading") {
    return (
      <PageShell contentClassName="max-w-reading font-sans" aria-busy="true">
        <PageHeader
          eyebrow="Management"
          title="Loading your resource access."
          description="Resource authority is checked on the server for every read and change."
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

  return (
    <PageShell
      className={styles["page"]}
      contentClassName="max-w-reading pb-20 font-sans"
    >
      <PageHeader
        eyebrow="Management"
        title="The resources you are trusted to help run."
        description="Your account is an access key, not an Organization or a Cohort. Each card below comes from a current, revocable grant for this specific resource."
        actions={
          <Button asChild variant="secondary">
            <Link href="/">Explore the Map</Link>
          </Button>
        }
      />

      {managed.length > 0 ? (
        <section aria-labelledby="managed-heading" className="mt-10">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2
                id="managed-heading"
                className="text-base font-semibold text-foreground"
              >
                Managed resources
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                Make only the changes your role allows; every change remains
                attributable to you.
              </p>
            </div>
            <span className="text-xs tabular-nums text-foreground-tertiary">
              {managed.length}
            </span>
          </div>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {managed.map((resource) => (
              <ResourceCard
                key={`${resource.type}:${resource.id}`}
                resource={resource}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {participating.length > 0 ? (
        <section aria-labelledby="participating-heading" className="mt-12">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2
                id="participating-heading"
                className="text-base font-semibold text-foreground"
              >
                Your participation
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                These resources are visible to you, but do not grant operating
                authority.
              </p>
            </div>
            <span className="text-xs tabular-nums text-foreground-tertiary">
              {participating.length}
            </span>
          </div>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {participating.map((resource) => (
              <ResourceCard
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
            title="No resource access yet"
            description="When an Organization, Space, or Cohort invites you, the resource will appear here. Public discovery stays open without an account."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="secondary">
                  <Link href="/spaces">Browse Spaces</Link>
                </Button>
                <Button asChild>
                  <Link href="/">Open the Map</Link>
                </Button>
              </div>
            }
          />
        </section>
      ) : null}

      <p className="mt-12 max-w-2xl text-xs leading-5 text-foreground-tertiary">
        Buffalo Projects provides the software and public compilation. It does
        not become the owner of an Organization, Space, Cohort, or the decisions
        made there. To change access, contact the resource&apos;s owner or
        operator.
      </p>
    </PageShell>
  );
}
