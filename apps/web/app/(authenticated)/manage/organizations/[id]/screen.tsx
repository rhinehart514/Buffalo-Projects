"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageShell,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { getIdToken } from "@/lib/getIdToken";
import type {
  OrganizationPublicProjectionV1,
  OrganizationRecordV1,
} from "@/organizations/contracts";
import { useAuthStore } from "@/stores/authStore";

type PublicProjection = OrganizationPublicProjectionV1;

interface ManagedOrganizationPayload {
  readonly ok: true;
  readonly organization: OrganizationRecordV1;
  readonly role: "owner" | "steward";
  readonly permissions: readonly string[];
}

type LoadState = "loading" | "ready" | "missing" | "auth" | "error";
type AccessState = "managed" | "claim" | "pending" | "unavailable";

interface Notice {
  readonly tone: "success" | "error" | "conflict";
  readonly message: string;
}

function organizationPath(id: string): string {
  return `/api/organizations/${encodeURIComponent(id)}`;
}

function managePath(id: string): string {
  return `/api/manage/organizations/${encodeURIComponent(id)}`;
}

function splitValues(value: string): string[] {
  return value
    .split(/[\n,]/u)
    .map((item) => item.trim())
    .filter(Boolean);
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

function PreviewCard({ projection }: { projection: PublicProjection }) {
  const organization = projection.organization;
  return (
    <Card variant="panel" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow-strong">Exact public projection</p>
          <h2 className="mt-2 text-xl font-semibold text-foreground">
            {organization.displayName}
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Revision {organization.revision} · {organization.identityState}{" "}
            identity · {organization.stewardship} stewardship
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link
            href={`/organizations/${encodeURIComponent(organization.slug)}`}
          >
            Open public page
          </Link>
        </Button>
      </div>

      <p className="mt-5 max-w-2xl text-sm leading-6 text-foreground-secondary">
        This is the same source-backed projection used by the public page. Jobs,
        Events, and source observations remain credited to their own publishers;
        stewardship edits only the authored Organization fields.
      </p>

      <dl className="mt-6 grid gap-4 border-y border-border py-4 sm:grid-cols-4">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
            Jobs
          </dt>
          <dd className="mt-1 text-lg font-semibold text-foreground">
            {projection.jobs.length}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
            Events
          </dt>
          <dd className="mt-1 text-lg font-semibold text-foreground">
            {projection.events.length}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
            Sources
          </dt>
          <dd className="mt-1 text-lg font-semibold text-foreground">
            {projection.sources.length}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
            Locations
          </dt>
          <dd className="mt-1 text-lg font-semibold text-foreground">
            {projection.observedLocations.length}
          </dd>
        </div>
      </dl>

      {organization.authoredDescription ? (
        <p className="mt-5 text-sm leading-6 text-foreground-secondary">
          {organization.authoredDescription}
        </p>
      ) : (
        <p className="mt-5 text-sm text-foreground-tertiary">
          No Organization-authored description is published yet.
        </p>
      )}

      {projection.sources.length > 0 ? (
        <div className="mt-5 border-t border-border pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
            Credited sources
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {projection.sources.map((source) => (
              <li key={source.sourceId}>
                <a
                  className="text-foreground underline decoration-border-signal underline-offset-4 hover:text-success"
                  href={source.canonicalUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.ownerName} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

function PendingCard({
  organization,
}: {
  organization: PublicProjection["organization"];
}) {
  return (
    <Card variant="raised" padding="lg">
      <p className="eyebrow-strong">Stewardship review</p>
      <h2 className="mt-2 text-xl font-semibold text-foreground">
        A request is already under review
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-foreground-secondary">
        {organization.displayName} remains publicly readable while review is
        pending. A request is not a grant: no Organization access has been
        created from an email address alone.
      </p>
    </Card>
  );
}

function ClaimCard({
  organization,
  onSubmitted,
}: {
  readonly organization: PublicProjection["organization"];
  readonly onSubmitted: () => void;
}) {
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [state, setState] = useState<"idle" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error(
          "Sign in with a verified email to request stewardship.",
        );
      }
      const response = await fetch(
        `/api/organizations/${encodeURIComponent(organization.id)}/claim`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: organization.revision,
            reason,
            evidenceUrls: splitValues(evidence),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await responseError(response, "Unable to submit the request."),
        );
      }
      onSubmitted();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to submit the request.",
      );
    } finally {
      setState("idle");
    }
  }

  return (
    <Card variant="raised" padding="lg">
      <p className="eyebrow-strong">Unclaimed source-backed record</p>
      <h2 className="mt-2 text-xl font-semibold text-foreground">
        Request stewardship of {organization.displayName}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-foreground-secondary">
        Tell the review team why you represent this Organization and include
        evidence they can check. Submission creates a pending review record; it
        does not change the Organization or grant access.
      </p>
      <form
        className="mt-6 grid gap-5"
        onSubmit={(event) => void submit(event)}
      >
        <Textarea
          label="Why should this request be approved?"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Describe your relationship to the Organization and the authored fields you would maintain."
          required
          maxLength={2_000}
          rows={5}
        />
        <Textarea
          label="Evidence URLs"
          helperText="Optional. One HTTP(S) URL per line."
          value={evidence}
          onChange={(event) => setEvidence(event.target.value)}
          placeholder="https://example.org/about"
          rows={3}
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div>
          <Button
            type="submit"
            status={state === "saving" ? "pending" : undefined}
            disabled={!reason.trim()}
          >
            Send for review
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ManagedCard({
  organization,
  role,
  permissions,
  projection,
  onSaved,
  onPreview,
  onExport,
  notice,
  onConflict,
}: {
  readonly organization: OrganizationRecordV1;
  readonly role: "owner" | "steward";
  readonly permissions: readonly string[];
  readonly projection: PublicProjection;
  readonly onSaved: (organization: OrganizationRecordV1) => void;
  readonly onPreview: (projection: PublicProjection) => void;
  readonly onExport: () => Promise<void>;
  readonly notice: Notice | null;
  readonly onConflict: () => void;
}) {
  const [displayName, setDisplayName] = useState(organization.displayName);
  const [aliases, setAliases] = useState(organization.aliases.join("\n"));
  const [website, setWebsite] = useState(organization.canonicalWebsite ?? "");
  const [description, setDescription] = useState(
    organization.authoredDescription ?? "",
  );
  const [reason, setReason] = useState(
    "Maintain Organization-authored information",
  );
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(organization.displayName);
    setAliases(organization.aliases.join("\n"));
    setWebsite(organization.canonicalWebsite ?? "");
    setDescription(organization.authoredDescription ?? "");
  }, [organization]);

  const canExport = permissions.includes("export");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your session has expired. Sign in again.");
      }
      const response = await fetch(managePath(organization.id), {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: organization.revision,
          reason,
          displayName,
          aliases: splitValues(aliases),
          canonicalWebsite: website.trim() || null,
          authoredDescription: description.trim() || null,
        }),
      });
      if (!response.ok) {
        const message = await responseError(
          response,
          "Unable to save Organization fields.",
        );
        if (response.status === 409) {
          onConflict();
        }
        throw new Error(message);
      }
      const body = (await response.json()) as {
        organization: OrganizationRecordV1;
      };
      onSaved(body.organization);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save Organization fields.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function compilePreview() {
    setPreviewing(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your session has expired. Sign in again.");
      }
      const response = await fetch(`${managePath(organization.id)}/preview`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: organization.revision,
        }),
      });
      if (!response.ok) {
        const message = await responseError(
          response,
          "Unable to review the public projection.",
        );
        if (response.status === 409) {
          onConflict();
        }
        throw new Error(message);
      }
      const body = (await response.json()) as { projection: PublicProjection };
      onPreview(body.projection);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to review the public projection.",
      );
    } finally {
      setPreviewing(false);
    }
  }

  async function exportOrganization() {
    setExporting(true);
    setError(null);
    try {
      await onExport();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to export this Organization.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <Card variant="panel" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow-strong">
              {role === "owner" ? "Owner" : "Steward"} controls
            </p>
            <h2 className="mt-2 text-xl font-semibold text-foreground">
              Authored Organization fields
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Revision {organization.revision}. Source-owned Jobs, Events,
              identity, and lifecycle stay outside this form.
            </p>
          </div>
          <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground-secondary">
            {role}
          </span>
        </div>
        <form
          className="mt-6 grid gap-5"
          onSubmit={(event) => void save(event)}
        >
          <Input
            label="Display name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
            maxLength={240}
          />
          <Textarea
            label="Aliases"
            helperText="One alias per line; aliases never replace the canonical display name."
            value={aliases}
            onChange={(event) => setAliases(event.target.value)}
            rows={3}
          />
          <Input
            label="Canonical website"
            type="url"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            placeholder="https://example.org"
          />
          <Textarea
            label="Authored description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={4_000}
            rows={5}
          />
          <Input
            label="Change note"
            helperText="Stored with the revision so later stewards can understand the edit."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
            maxLength={500}
          />
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p
              className={
                notice.tone === "error" || notice.tone === "conflict"
                  ? "text-sm text-destructive"
                  : "text-sm text-success"
              }
              role="status"
            >
              {notice.message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              status={saving ? "pending" : undefined}
              disabled={!displayName.trim() || !reason.trim()}
            >
              Save authored fields
            </Button>
            <Button
              type="button"
              variant="secondary"
              status={previewing ? "pending" : undefined}
              onClick={() => void compilePreview()}
            >
              Review public projection
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card variant="panel" padding="lg">
          <p className="eyebrow-strong">Export</p>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            Take the Organization record with you
          </h2>
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            Export includes the private Organization record, current grants, and
            source connections permitted to your role. It never changes the
            record.
          </p>
          <Button
            className="mt-5"
            type="button"
            variant="secondary"
            status={exporting ? "pending" : undefined}
            disabled={!canExport}
            onClick={() => void exportOrganization()}
          >
            {canExport ? "Download private export" : "Owner export only"}
          </Button>
          {!canExport ? (
            <p className="mt-3 text-xs leading-5 text-foreground-tertiary">
              A steward can maintain authored fields, but only the Organization
              owner can export grants and source connections.
            </p>
          ) : null}
        </Card>

        <Card variant="panel" padding="lg">
          <p className="eyebrow-strong">Embed controls</p>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            Public embed is intentionally gated
          </h2>
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            Organization embeds need an explicit origin policy and revocation
            path. Those controls are not enabled yet, so no embed configuration
            is being stored or implied.
          </p>
          <Button className="mt-5" type="button" variant="secondary" disabled>
            Embed configuration unavailable
          </Button>
        </Card>
      </div>

      <Card variant="panel" padding="lg">
        <p className="eyebrow-strong">Public preview</p>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          The preview above remains the canonical read. Use the public page to
          inspect the full rendered surface after a successful save or
          compilation.
        </p>
        <Link
          className="mt-4 inline-block text-sm font-medium text-success underline underline-offset-4"
          href={`/organizations/${encodeURIComponent(projection.organization.slug)}`}
        >
          View the public Organization surface →
        </Link>
      </Card>
    </>
  );
}

export function OrganizationManagementScreen({
  organizationId,
}: {
  organizationId: string;
}) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const authLoading = useAuthStore((state) => state.loading);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [access, setAccess] = useState<AccessState>("unavailable");
  const [projection, setProjection] = useState<PublicProjection | null>(null);
  const [managed, setManaged] = useState<ManagedOrganizationPayload | null>(
    null,
  );
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    setNotice(null);
    try {
      const publicResponse = await fetch(organizationPath(organizationId), {
        cache: "no-store",
      });
      if (publicResponse.status === 404) {
        setProjection(null);
        setManaged(null);
        setLoadState("missing");
        return;
      }
      if (!publicResponse.ok) {
        throw new Error(
          await responseError(
            publicResponse,
            "Public Organization could not be loaded.",
          ),
        );
      }
      const nextProjection = (await publicResponse.json()) as PublicProjection;
      if (!nextProjection.organization) {
        throw new Error("Public Organization projection is invalid.");
      }
      setProjection(nextProjection);

      const token = await getIdToken();
      if (!token) {
        setManaged(null);
        setAccess("claim");
        setLoadState("auth");
        return;
      }
      const manageResponse = await fetch(managePath(organizationId), {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (manageResponse.status === 401) {
        setManaged(null);
        setLoadState("auth");
        return;
      }
      if (manageResponse.status === 404) {
        setManaged(null);
        let subjectStatus: "pending" | "available" | null = null;
        try {
          const claimStatusResponse = await fetch(
            `/api/organizations/${encodeURIComponent(organizationId)}/claim`,
            {
              headers: { Authorization: `Bearer ${token}` },
              cache: "no-store",
            },
          );
          if (claimStatusResponse.ok) {
            const claimStatus = (await claimStatusResponse.json()) as {
              status?: unknown;
            };
            subjectStatus =
              claimStatus.status === "pending" ? "pending" : "available";
          }
        } catch {
          // The public stewardship state remains a safe fallback when status
          // lookup is unavailable.
        }
        setAccess(
          subjectStatus === "pending"
            ? "pending"
            : nextProjection.organization.stewardship === "unclaimed"
              ? "claim"
              : nextProjection.organization.stewardship === "pending"
                ? "pending"
                : "unavailable",
        );
        setLoadState("ready");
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
      setAccess("managed");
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
  }, [organizationId]);

  useEffect(() => {
    if (!initialized || authLoading) {
      return;
    }
    void load();
  }, [authLoading, initialized, load, user]);

  const preview = useMemo(() => projection, [projection]);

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

  function saved(nextOrganization: OrganizationRecordV1) {
    if (!projection || !managed) {
      return;
    }
    setManaged({ ...managed, organization: nextOrganization });
    setProjection({
      ...projection,
      organization: {
        ...projection.organization,
        ...nextOrganization,
      },
    });
    setNotice({
      tone: "success",
      message:
        "Authored fields saved. The public projection is ready to review.",
    });
  }

  if (!initialized || authLoading || loadState === "loading") {
    return (
      <PageShell contentClassName="max-w-reading font-sans" aria-busy="true">
        <PageHeader
          eyebrow="Organization stewardship"
          title="Loading the public record and your authority."
          description="The public projection and your current grant are checked separately."
        />
        <Skeleton className="mt-8 h-56 rounded-card border border-border" />
        <Skeleton className="mt-5 h-80 rounded-card border border-border" />
      </PageShell>
    );
  }

  if (loadState === "missing" || !preview) {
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

  if (loadState === "auth") {
    return (
      <PageShell contentClassName="max-w-reading font-sans">
        <PageHeader
          eyebrow="Organization stewardship"
          title="Sign in to request or manage this record."
          description="Public discovery stays open, but stewardship requests require a verified account session."
          actions={
            <Button asChild variant="secondary">
              <Link href="/signin">Sign in</Link>
            </Button>
          }
        />
        <div className="mt-8">
          <PreviewCard projection={preview} />
        </div>
      </PageShell>
    );
  }

  const claimable = access === "claim";
  const pending = access === "pending";

  return (
    <PageShell contentClassName="max-w-reading pb-20 font-sans">
      <PageHeader
        eyebrow="Organization stewardship"
        title={preview.organization.displayName}
        description={
          managed
            ? "Maintain only authored Organization fields within your current, revocable grant."
            : "Review the source-backed public record and choose whether to request stewardship."
        }
        actions={
          <Button asChild variant="ghost">
            <Link href="/manage">All management</Link>
          </Button>
        }
      />

      <div className="mt-8 grid gap-5">
        <PreviewCard projection={preview} />
        {managed ? (
          <ManagedCard
            organization={managed.organization}
            role={managed.role}
            permissions={managed.permissions}
            projection={preview}
            onSaved={saved}
            onPreview={(next) => {
              setProjection(next);
              setNotice({
                tone: "success",
                message: "Public projection compiled at the current revision.",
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
        ) : claimable ? (
          <ClaimCard
            organization={preview.organization}
            onSubmitted={() => {
              setAccess("pending");
              setNotice({
                tone: "success",
                message:
                  "Request submitted for review. No Organization access was granted.",
              });
            }}
          />
        ) : pending ? (
          <PendingCard organization={preview.organization} />
        ) : (
          <Card variant="raised" padding="lg">
            <p className="eyebrow-strong">Stewardship unavailable</p>
            <h2 className="mt-2 text-xl font-semibold text-foreground">
              This record is not accepting a new request
            </h2>
            <p className="mt-3 text-sm leading-6 text-foreground-secondary">
              The public projection remains available, but the Organization is
              already stewarded, disputed, or otherwise unavailable for a new
              claim.
            </p>
          </Card>
        )}
      </div>
    </PageShell>
  );
}
