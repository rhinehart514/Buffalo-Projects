"use client";

import { useCallback, useEffect, useState } from "react";

import type { OrganizationSpaceLink } from "../../../../(public)/organizations/[slug]/OrganizationPublicView";
import workbench from "../../Workbench.module.css";

import { LiveOrganizationRecord } from "./LiveOrganizationRecord";
import {
  OrganizationEditor,
  type OrganizationEditorNotice,
} from "./OrganizationEditor";
import { OrganizationEmbedSettings } from "./OrganizationEmbedSettings";
import { OrganizationEventSources } from "./OrganizationEventSources";
import { OrganizationInbox } from "./OrganizationInbox";
import { OrganizationSourceConnections } from "./OrganizationSourceConnections";
import { OrganizationWorkspace } from "./OrganizationWorkspace";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";
import { emitManagedResourcesChanged } from "@/components/workspace/ManagedResources";
import { getIdToken } from "@/lib/http/getIdToken";
import type {
  OrganizationPublicProjectionV1,
  OrganizationRecordV1,
  OrganizationSourceConnectionV1,
} from "@/organizations/contracts";
import { useAuthStore } from "@/stores/authStore";

interface ManagedOrganizationPayload {
  readonly ok: true;
  readonly organization: OrganizationRecordV1;
  readonly role: "owner" | "steward" | "viewer";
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
  inboxEnabled = false,
}: {
  readonly organizationId: string;
  readonly onAccessRedirect?: (href: string) => void;
  /** Buffalo Inbox is live (server switch); shows the organization's address. */
  readonly inboxEnabled?: boolean;
}) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const authLoading = useAuthStore((state) => state.loading);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [projection, setProjection] =
    useState<OrganizationPublicProjectionV1 | null>(null);
  const [projectionError, setProjectionError] = useState(false);
  const [reviewProjection, setReviewProjection] =
    useState<OrganizationPublicProjectionV1 | null>(null);
  const [managed, setManaged] = useState<ManagedOrganizationPayload | null>(
    null,
  );
  const [notice, setNotice] = useState<OrganizationEditorNotice | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    setNotice(null);
    setProjectionError(false);
    try {
      const token = await getIdToken();
      if (!token) {
        const publicResponse = await fetch(organizationPath(organizationId), {
          cache: "no-store",
        });
        if (publicResponse.status === 404) {
          setManaged(null);
          setProjection(null);
          setLoadState("missing");
          return;
        }
        if (!publicResponse.ok) {
          throw new Error(
            "Organization information could not be loaded. Try again.",
          );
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
        if (publicResponse.status === 404) {
          setManaged(null);
          setProjection(null);
          setLoadState("missing");
          return;
        }
        if (!publicResponse.ok) {
          throw new Error(
            "Organization information could not be loaded. Try again.",
          );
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
      setProjectionError(!publicResponse.ok && publicResponse.status !== 404);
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
    emitManagedResourcesChanged();
    setProjection(nextProjection);
    setProjectionError(false);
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
    emitManagedResourcesChanged();
    setProjection(null);
    setProjectionError(false);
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
    emitManagedResourcesChanged();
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
      setProjectionError(!response.ok && response.status !== 404);
      setProjection(
        response.ok
          ? ((await response.json()) as OrganizationPublicProjectionV1)
          : null,
      );
    } catch {
      setProjection(null);
      setProjectionError(true);
    }
  }

  if (
    !initialized ||
    authLoading ||
    loadState === "loading" ||
    loadState === "redirecting"
  ) {
    return (
      <PageShell
        contentClassName="max-w-reading font-sans"
        aria-busy="true"
        tabIndex={0}
      >
        <PageHeader
          eyebrow="Your organization"
          title={
            loadState === "redirecting"
              ? "Opening your access request…"
              : "Loading your organization…"
          }
          description="Checking your access and loading your team’s work."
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
          title="Couldn’t load your organization"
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
    <PageShell
      className={workbench["page"]}
      contentClassName={workbench["content"]}
    >
      <PageHeader
        eyebrow="Your organization"
        title={managed.organization.displayName}
        description={
          managed.organization.lifecycle === "active"
            ? "Manage your offerings with your team and see whether people are finding them."
            : "Work on your organization’s information privately. Saving does not publish or reactivate its page."
        }
      />

      <OrganizationWorkspace
        key={organizationId}
        organization={managed.organization}
        role={managed.role}
        permissions={managed.permissions}
        projection={projection}
        sources={managed.sources ?? []}
        onChanged={(organization) => setManaged({ ...managed, organization })}
      >
        <nav
          className={workbench["navigation"]}
          aria-label="Organization management sections"
        >
          <a href="#organization-information">Information</a>
          <a href="#organization-sources">Sources</a>
          <a href="#organization-event-sources">Event sources</a>
          {managed.permissions.includes("publish") ? (
            <a href="#organization-embedding">Website embed</a>
          ) : null}
          <a href="#organization-preview">Page preview</a>
        </nav>
        <div className={workbench["editorLayout"]}>
          <div className={workbench["editorColumn"]}>
            <div id="organization-information" className="scroll-mt-28">
              <OrganizationEditor
                organization={managed.organization}
                role={managed.role}
                permissions={managed.permissions}
                onPreviewed={setReviewProjection}
                onPublished={published}
                onLifecycleChanged={lifecycleChanged}
                onSaved={(organization) => {
                  setManaged({ ...managed, organization });
                  emitManagedResourcesChanged();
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
            </div>
            <div id="organization-sources" className="scroll-mt-28">
              <OrganizationSourceConnections
                organizationId={managed.organization.id}
                revision={managed.organization.revision}
                initialSources={managed.sources ?? []}
                canConnect={managed.permissions.includes("connect-source")}
                onChanged={organizationChanged}
              />
            </div>
            <div id="organization-event-sources" className="scroll-mt-28">
              <OrganizationEventSources
                organizationId={managed.organization.id}
                canSubmit={managed.permissions.includes("connect-source")}
              />
            </div>
            {inboxEnabled &&
            managed.organization.lifecycle === "active" &&
            managed.permissions.includes("connect-source") ? (
              <div id="organization-inbox" className="scroll-mt-28">
                <OrganizationInbox slug={managed.organization.slug} />
              </div>
            ) : null}
            {managed.permissions.includes("publish") ? (
              <div id="organization-embedding" className="scroll-mt-28">
                <OrganizationEmbedSettings
                  organizationId={managed.organization.id}
                  organizationSlug={managed.organization.slug}
                  organizationName={managed.organization.displayName}
                  organizationRevision={managed.organization.revision}
                />
              </div>
            ) : null}
          </div>
          <div id="organization-preview" className={workbench["previewColumn"]}>
            {visibleProjection ? (
              <LiveOrganizationRecord
                projection={visibleProjection}
                spaces={managed.spaces}
                state={reviewProjection ? "preview" : "live"}
              />
            ) : (
              <Surface className="p-6">
                <p className="eyebrow-strong">
                  {projectionError
                    ? "Could not load public information"
                    : "Not publicly rendered"}
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  This Organization remains manageable.
                </h2>
                <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                  {projectionError
                    ? "Your access is confirmed, but we couldn’t load the public information. You can keep editing. This does not mean your organization was withdrawn."
                    : "Its private record and active grants remain available, but an inactive or closed Organization has no public projection to preview or publish."}
                </p>
                {projectionError ? (
                  <Button
                    className="mt-4"
                    variant="secondary"
                    onClick={() => void refreshProjection()}
                  >
                    Retry public information
                  </Button>
                ) : null}
              </Surface>
            )}
          </div>
        </div>
      </OrganizationWorkspace>
    </PageShell>
  );
}
