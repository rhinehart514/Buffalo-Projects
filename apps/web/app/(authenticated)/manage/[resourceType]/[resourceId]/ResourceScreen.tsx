"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import styles from "../../Manage.module.css";

import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
} from "@/components/ui";
import { getIdToken } from "@/lib/getIdToken";
import { normalizeManagedResourceType } from "@/lib/managedResourceRoutes";
import { useAuthStore } from "@/stores/authStore";

type ResourceType = "organization" | "space" | "cohort";

interface ResourceSummary {
  readonly type: ResourceType;
  readonly id: string;
  readonly slug: string | null;
  readonly name: string;
  readonly role: string;
  readonly lifecycle: string;
  readonly permissions: readonly string[];
  readonly canManage: boolean;
}

interface ResourceResponse {
  readonly summary: ResourceSummary;
  readonly resource: Record<string, unknown>;
}

function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function displayValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value === null) {
    return "Not set";
  }
  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "None";
  }
  return JSON.stringify(value);
}

export function ResourceScreen() {
  const params = useParams<{ resourceType: string; resourceId: string }>();
  const user = useAuthStore((state) => state.user);
  const [payload, setPayload] = useState<ResourceResponse | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">(
    "loading",
  );

  useEffect(() => {
    if (!user || !params.resourceType || !params.resourceId) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const apiResourceType = normalizeManagedResourceType(
          params.resourceType,
        );
        if (!apiResourceType) {
          setState("missing");
          return;
        }
        const token = await getIdToken();
        if (!token) {
          throw new Error("authentication required");
        }
        const response = await fetch(
          `/api/manage/resources/${apiResourceType}/${encodeURIComponent(params.resourceId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        if (response.status === 404) {
          setState("missing");
          return;
        }
        if (!response.ok) {
          throw new Error("resource read failed");
        }
        setPayload((await response.json()) as ResourceResponse);
        setState("ready");
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        setState("error");
      }
    })();
    return () => controller.abort();
  }, [params.resourceId, params.resourceType, user]);

  if (state === "loading") {
    return (
      <PageShell contentClassName="max-w-reading font-sans" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-5 h-40 rounded-card border border-border" />
      </PageShell>
    );
  }

  if (state !== "ready" || !payload) {
    return (
      <PageShell contentClassName="max-w-reading font-sans">
        <EmptyState
          variant={state === "error" ? "error" : "default"}
          title={
            state === "error"
              ? "Could not load this resource"
              : "Resource unavailable"
          }
          description="It may have been withdrawn or your grant may have changed. Nothing was changed."
          action={{ label: "Back to management", href: "/manage" }}
        />
      </PageShell>
    );
  }

  const { summary, resource } = payload;
  const publicHref = summary.slug
    ? `/${summary.type}s/${encodeURIComponent(summary.slug)}`
    : null;
  const visibleFields = Object.entries(resource).filter(
    ([key]) =>
      ![
        "id",
        "schemaVersion",
        "revision",
        "createdAt",
        "updatedAt",
        "operatorAcceptances",
        "fieldAttributions",
      ].includes(key),
  );

  return (
    <PageShell
      className={styles["page"]}
      contentClassName="max-w-reading pb-20 font-sans"
    >
      <PageHeader
        eyebrow={`${titleCase(summary.type)} · ${titleCase(summary.role)}`}
        title={summary.name}
        description={`${titleCase(summary.lifecycle)} resource. Your current authority is checked again on every change.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="ghost">
              <Link href="/manage">All resources</Link>
            </Button>
            {publicHref ? (
              <Button asChild variant="secondary">
                <Link href={publicHref}>Public view</Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Card variant="panel" padding="lg">
          <h2 className="text-base font-semibold text-foreground">
            Authored resource information
          </h2>
          <dl className="mt-5 divide-y divide-border border-y border-border">
            {visibleFields.length > 0 ? (
              visibleFields.map(([key, value]) => (
                <div
                  key={key}
                  className="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-5"
                >
                  <dt className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
                    {titleCase(key)}
                  </dt>
                  <dd className="break-words text-sm leading-6 text-foreground-secondary">
                    {displayValue(value)}
                  </dd>
                </div>
              ))
            ) : (
              <p className="py-4 text-sm text-foreground-secondary">
                No authored fields have been added yet.
              </p>
            )}
          </dl>
        </Card>

        <Card variant="raised" padding="lg" className="h-fit">
          <p className="eyebrow-strong">Current grant</p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {titleCase(summary.role)}
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            {summary.canManage
              ? "You can make changes within the permissions below."
              : "You can read this resource, but operating authority stays with its managers."}
          </p>
          <ul className="mt-5 space-y-2 border-t border-border pt-4 text-xs leading-5 text-foreground-secondary">
            {summary.permissions.map((permission) => (
              <li key={permission}>{titleCase(permission)}</li>
            ))}
          </ul>
        </Card>
      </div>
    </PageShell>
  );
}
