"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { OrganizationSpaceLink } from "../../../../(public)/organizations/[slug]/OrganizationPublicView";

import { LiveOrganizationRecord } from "./LiveOrganizationRecord";
import {
  OrganizationEditor,
  type OrganizationEditorNotice,
} from "./OrganizationEditor";
import { OrganizationEmbedSettings } from "./OrganizationEmbedSettings";
import { OrganizationSourceConnections } from "./OrganizationSourceConnections";

import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";
import { getIdToken } from "@/lib/getIdToken";
import type {
  OrganizationPublicProjectionV1,
  OrganizationRecordV1,
  OrganizationSourceConnectionV1,
} from "@/organizations/contracts";
import { useAuthStore } from "@/stores/authStore";

interface ManagedOrganizationPayload {
  readonly ok: true;
  readonly organization: OrganizationRecordV1;
  readonly role: "owner" | "steward";
  readonly permissions: readonly string[];
  readonly sources?: readonly OrganizationSourceConnectionV1[];
  readonly spaces?: readonly OrganizationSpaceLink[];
}

type LoadState = "loading" | "ready" | "redirecting" | "missing" | "error";

function organizationPath(id: string): string {
  return `/api/organizations/${encodeURIComponent(id)}`;
}

function managePath(id: string): string {
  return `/api/manage/organizations/${encodeURIComponent(id)}`;
}

function claimPath(slug: string): string {
  return `/organizations/${encodeURIComponent(slug)}/claim`;
}

function navigateToClaim(href: string): void {
  window.location.assign(href);
}

async function responseError(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : fallback;
  } catch {
    return fallback;
  }
}

export function OrganizationManagementScreen({
  organizationId,
  onAccessRedirect = navigateToClaim,
}: {
  readonly organizationId: string;
  readonly onAccessRedirect?: (href: string) => void;
}) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const authLoading = useAuthStore((state) => state.loading);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [projection, setProjection] =
    useState<OrganizationPublicProjectionV1 | null>(null);
  const [reviewProjection, setReviewProjection] =
    useState<OrganizationPublicProjectionV1 | null>(null);
  const [managed, setManaged] = useState<ManagedOrganizationPayload | null>(
    null,
  );
  const [notice, setNotice] = useState<OrganizationEditorNotice | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    setNotice(null);
    try {
      const token = await getIdToken();
      if (!token) {
        const publicResponse = await fetch(organizationPath(organizationId), {
          cache: "no-store",
        });
        if (!publicResponse.ok) {
          setManaged(null);
          setProjection(null);
          setLoadState("missing");
          return;
        }
        const nextProjection =
          (await publicResponse.json()) as OrganizationPublicProjectionV1;
        setManaged(null);
        setLoadState("redirecting");
        onAccessRedirect(claimPath(nextProjection.organization.slug));
        return;
      }
      const manageResponse = await fetch(managePath(organizationId), {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (manageResponse.status === 401 || manageResponse.status === 404) {
        const publicResponse = await fetch(organizationPath(organizationId), {
          cache: "no-store",
        });
        if (!publicResponse.ok) {
          setManaged(null);
          setProjection(null);
          setLoadState("missing");
          return;
        }
        const nextProjection =
          (await publicResponse.json()) as OrganizationPublicProjectionV1;
        setManaged(null);
        setLoadState("redirecting");
        onAccessRedirect(claimPath(nextProjection.organization.slug));
        return;
      }
      if (!manageResponse.ok) {
        throw new Error(
          await responseError(
            manageResponse,
            "Organization access could not be loaded.",
          ),
        );
      }
      const managedBody =
        (await manageResponse.json()) as ManagedOrganizationPayload;
      setManaged(managedBody);
      const publicResponse = await fetch(organizationPath(organizationId), {
        cache: "no-store",
      });
      setProjection(
        publicResponse.ok
          ? ((await publicResponse.json()) as OrganizationPublicProjectionV1)
          : null,
      );
      setLoadState("ready");
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") {
        return;
      }
      setLoadState("error");
      setNotice({
        tone: "error",
        message:
          cause instanceof Error
            ? cause.message
            : "Organization could not be loaded.",
      });
    }
  }, [onAccessRedirect, organizationId]);

  useEffect(() => {
    if (!initialized || authLoading) {
      return;
    }
    void load();
  }, [authLoading, initialized, load, user]);

  async function downloadExport() {
    if (!managed) {
      return;
    }
    const token = await getIdToken();
    if (!token) {
      throw new Error("Your session has expired. Sign in again.");
    }
    const response = await fetch(
      `${managePath(managed.organization.id)}/export`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: managed.organization.revision,
        }),
      },
    );
    if (!response.ok) {
      throw new Error(
        await responseError(response, "Unable to export this Organization."),
      );
    }
    const body = (await response.json()) as { export: unknown };
    const blob = new Blob([JSON.stringify(body.export, null, 2)], {
      type: "application/json",
    });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `organization-${managed.organization.slug}-export.json`;
    anchor.click();
    URL.revokeObjectURL(href);
    setNotice({
      tone: "success",
      message: "Private Organization export downloaded.",
    });
  }

  function published(
    nextOrganization: OrganizationRecordV1,
    nextProjection: OrganizationPublicProjectionV1,
  ) {
    if (!managed) {
      return;
    }
    const activating =
      managed.organization.lifecycle !== "active" &&
      nextOrganization.lifecycle === "active";
    setManaged({ ...managed, organization: nextOrganization });
    setProjection(nextProjection);
    setReviewProjection(null);
    setNotice({
      tone: "success",
      message: activating
        ? "Organization activated. The live public record is now available."
        : "Public revision saved. The live record now reflects it.",
    });
  }

  function lifecycleChanged(nextOrganization: OrganizationRecordV1): void {
    if (!managed) {
      return;
    }
    setManaged({ ...managed, organization: nextOrganization });
    setProjection(null);
    setReviewProjection(null);
    setNotice({
      tone: "success",
      message: "Organization withdrawn. Its private record remains available.",
    });
  }

  function organizationChanged(nextOrganization: OrganizationRecordV1): void {
    if (!managed) {
      return;
    }
    setManaged({ ...managed, organization: nextOrganization });
    setReviewProjection(null);
    setNotice({
      tone: "success",
      message:
        "Source attribution updated. The public projection will use the new connection.",
    });
    void refreshProjection();
  }

  async function refreshProjection(): Promise<void> {
    try {
      const response = await fetch(organizationPath(organizationId), {
        cache: "no-store",
      });
      setProjection(
        response.ok
          ? ((await response.json()) as OrganizationPublicProjectionV1)
          : null,
      );
    } catch {
      setNotice({
        tone: "error",
        message:
          "The source changed, but the public projection could not be refreshed.",
      });
    }
  }

  if (
    !initialized ||
    authLoading ||
    loadState === "loading" ||
    loadState === "redirecting"
  ) {
    return (
      <PageShell contentClassName="max-w-reading font-sans" aria-busy="true">
        <PageHeader
          eyebrow="Organization stewardship"
          title={
            loadState === "redirecting"
              ? "Opening stewardship status."
              : "Loading the public record and your authority."
          }
          description="Management opens only after the server confirms an active Organization grant."
        />
        <Skeleton className="mt-8 h-56 rounded-card border border-border" />
        <Skeleton className="mt-5 h-80 rounded-card border border-border" />
      </PageShell>
    );
  }

  if (loadState === "error") {
    return (
      <PageShell contentClassName="max-w-reading font-sans">
        <EmptyState
          variant="error"
          title="Could not load Organization stewardship"
          description={notice?.message ?? "Nothing was changed. Try again."}
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      </PageShell>
    );
  }

  if (loadState === "missing") {
    return (
      <PageShell contentClassName="max-w-reading font-sans">
        <EmptyState
          title="Organization record unavailable"
          description="This public record may have been withdrawn or the link may be out of date. Nothing was changed."
          action={{ label: "Back to management", href: "/manage" }}
        />
      </PageShell>
    );
  }

  if (!managed) {
    return null;
  }
  const visibleProjection = reviewProjection ?? projection;

  return (
    <PageShell contentClassName="max-w-reading pb-20 font-sans">
      <PageHeader
        eyebrow="Organization stewardship"
        title={managed.organization.displayName}
        description={
          managed.organization.lifecycle === "active"
            ? "Maintain authored Organization fields within your current, revocable grant. Saving creates a public revision; observed records keep their own authority."
            : "Maintain private Organization fields within your current, revocable grant. Saving does not publish or reactivate this record."
        }
        actions={
          <ButtonLink render={<Link href="/manage" />} variant="ghost">
            All management
          </ButtonLink>
        }
      />

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.78fr)]">
        <div className="grid gap-5">
          <OrganizationEditor
            organization={managed.organization}
            role={managed.role}
            permissions={managed.permissions}
            onPreviewed={setReviewProjection}
            onPublished={published}
            onLifecycleChanged={lifecycleChanged}
            onSaved={(organization) => {
              setManaged({ ...managed, organization });
              setReviewProjection(null);
              setNotice({
                tone: "success",
                message:
                  "Private changes saved. This Organization remains unpublished.",
              });
            }}
            onExport={downloadExport}
            notice={notice}
            onConflict={() =>
              setNotice({
                tone: "conflict",
                message:
                  "This Organization changed elsewhere. Reload before making another edit.",
              })
            }
          />
          <OrganizationSourceConnections
            organizationId={managed.organization.id}
            revision={managed.organization.revision}
            initialSources={managed.sources ?? []}
            canConnect={managed.permissions.includes("connect-source")}
            onChanged={organizationChanged}
          />
          {managed.permissions.includes("publish") ? (
            <OrganizationEmbedSettings
              organizationId={managed.organization.id}
              organizationRevision={managed.organization.revision}
            />
          ) : null}
        </div>
        <div className="lg:sticky lg:top-8">
          {visibleProjection ? (
            <LiveOrganizationRecord
              projection={visibleProjection}
              spaces={managed.spaces}
              state={reviewProjection ? "preview" : "live"}
            />
          ) : (
            <Surface className="p-6">
              <p className="eyebrow-strong">Not publicly rendered</p>
              <h2 className="mt-2 text-xl font-semibold">
                This Organization remains manageable.
              </h2>
              <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                Its private record and active grants remain available, but an
                inactive or closed Organization has no public projection to
                preview or publish.
              </p>
            </Surface>
          )}
        </div>
      </div>
    </PageShell>
  );
}
