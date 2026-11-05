"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";
import {
  parseOrganizationRecord,
  parseOrganizationSourceConnection,
  type OrganizationRecordV1,
  type OrganizationSourceConnectionV1,
} from "@/organizations/contracts";

type SourceDomain = "organizations" | "jobs" | "events" | "spaces" | "cohorts";

interface SourceForm {
  sourceId: string;
  canonicalUrl: string;
  sourceOwnerName: string;
  acquisitionMethod: string;
  rights: string;
  supportedDomains: SourceDomain[];
}

interface SourceConnectCommand {
  readonly schemaVersion: 1;
  readonly expectedRevision: number;
  readonly reason: string;
  readonly sourceId: string;
  readonly canonicalUrl: string;
  readonly sourceOwnerName: string;
  readonly acquisitionMethod: string;
  readonly rights: string;
  readonly supportedDomains: SourceDomain[];
  requestId?: string;
}

interface SourceDisconnectCommand {
  readonly schemaVersion: 1;
  readonly expectedRevision: number;
  readonly reason: string;
  readonly sourceId: string;
  requestId?: string;
}

interface Props {
  readonly organizationId: string;
  readonly revision: number;
  readonly initialSources: readonly OrganizationSourceConnectionV1[];
  readonly canConnect: boolean;
  readonly onChanged: (organization: OrganizationRecordV1) => void;
}

const sourceMutationResponseSchema = z.object({
  organization: z.unknown().optional(),
  source: z.unknown().optional(),
});
const errorResponseSchema = z.object({ error: z.string().optional() });

const sourceDomains: readonly { value: SourceDomain; label: string }[] = [
  { value: "organizations", label: "Organizations" },
  { value: "jobs", label: "Jobs" },
  { value: "events", label: "Events" },
  { value: "spaces", label: "Spaces" },
  { value: "cohorts", label: "Cohorts" },
];

function emptyForm(): SourceForm {
  return {
    sourceId: "",
    canonicalUrl: "",
    sourceOwnerName: "",
    acquisitionMethod: "",
    rights: "",
    supportedDomains: ["organizations"],
  };
}

function managePath(organizationId: string): string {
  return `/api/manage/organizations/${encodeURIComponent(organizationId)}/sources`;
}

function requestId(): string | undefined {
  return globalThis.crypto?.randomUUID();
}

function sourceStatusLabel(
  status: OrganizationSourceConnectionV1["status"],
): string {
  return status === "active"
    ? "Connected"
    : status.charAt(0).toUpperCase() + status.slice(1);
}

async function responseError(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const parsed = errorResponseSchema.safeParse(await response.json());
    return parsed.success ? (parsed.data.error ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

function sortSources(
  sources: readonly OrganizationSourceConnectionV1[],
): OrganizationSourceConnectionV1[] {
  return [...sources].sort((left, right) =>
    left.sourceId.localeCompare(right.sourceId),
  );
}

export function OrganizationSourceConnections({
  organizationId,
  revision,
  initialSources,
  canConnect,
  onChanged,
}: Props) {
  const [sources, setSources] = useState(() => sortSources(initialSources));
  const [currentRevision, setCurrentRevision] = useState(revision);
  const [form, setForm] = useState<SourceForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] =
    useState<OrganizationSourceConnectionV1 | null>(null);
  const [error, setError] = useState<string | null>(null);
  const editingExisting = sources.some(
    (source) => source.sourceId === form.sourceId,
  );

  useEffect(() => {
    setSources(sortSources(initialSources));
    setCurrentRevision(revision);
  }, [initialSources, revision]);

  function updateForm<Key extends keyof SourceForm>(
    key: Key,
    value: SourceForm[Key],
  ): void {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleDomain(domain: SourceDomain, checked: boolean): void {
    setForm((current) => {
      const supportedDomains = checked
        ? [...new Set([...current.supportedDomains, domain])]
        : current.supportedDomains.filter((item) => item !== domain);
      return { ...current, supportedDomains };
    });
  }

  function openForm(source?: OrganizationSourceConnectionV1): void {
    setForm(
      source
        ? {
            sourceId: source.sourceId,
            canonicalUrl: source.canonicalUrl,
            sourceOwnerName: source.sourceOwnerName,
            acquisitionMethod: source.acquisitionMethod,
            rights: source.rights,
            supportedDomains: [...source.supportedDomains],
          }
        : emptyForm(),
    );
    setError(null);
    setFormOpen(true);
  }

  function closeForm(): void {
    if (!saving) {
      setFormOpen(false);
      setError(null);
    }
  }

  async function saveSource(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (saving || !canConnect) {
      return;
    }
    if (form.supportedDomains.length === 0) {
      setError("Choose at least one domain this source supports.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your session has expired. Sign in again.");
      }
      const command: SourceConnectCommand = {
        schemaVersion: 1,
        expectedRevision: currentRevision,
        reason: "Maintain Organization source connection",
        sourceId: form.sourceId.trim(),
        canonicalUrl: form.canonicalUrl.trim(),
        sourceOwnerName: form.sourceOwnerName.trim(),
        acquisitionMethod: form.acquisitionMethod.trim(),
        rights: form.rights.trim(),
        supportedDomains: form.supportedDomains,
      };
      const mutationRequestId = requestId();
      if (mutationRequestId !== undefined) {
        command.requestId = mutationRequestId;
      }
      const response = await fetch(managePath(organizationId), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(command),
      });
      if (!response.ok) {
        throw new Error(
          await responseError(
            response,
            "Unable to save this source connection.",
          ),
        );
      }
      const body = sourceMutationResponseSchema.parse(await response.json());
      const organization = parseOrganizationRecord(body.organization);
      const source = parseOrganizationSourceConnection(body.source);
      setCurrentRevision(organization.revision);
      setSources((current) =>
        sortSources([
          ...current.filter((item) => item.sourceId !== source.sourceId),
          source,
        ]),
      );
      setFormOpen(false);
      setForm(emptyForm());
      onChanged(organization);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save this source connection.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function disconnectSource(sourceId: string): Promise<void> {
    if (!canConnect) {
      return;
    }
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your session has expired. Sign in again.");
      }
      const command: SourceDisconnectCommand = {
        schemaVersion: 1,
        expectedRevision: currentRevision,
        reason: "Withdraw Organization source connection",
        sourceId,
      };
      const mutationRequestId = requestId();
      if (mutationRequestId !== undefined) {
        command.requestId = mutationRequestId;
      }
      const response = await fetch(managePath(organizationId), {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(command),
      });
      if (!response.ok) {
        throw new Error(
          await responseError(
            response,
            "Unable to withdraw this source connection.",
          ),
        );
      }
      const body = sourceMutationResponseSchema.parse(await response.json());
      const organization = parseOrganizationRecord(body.organization);
      const source = parseOrganizationSourceConnection(body.source);
      setCurrentRevision(organization.revision);
      setSources((current) =>
        sortSources([
          ...current.filter((item) => item.sourceId !== source.sourceId),
          source,
        ]),
      );
      setRemoveTarget(null);
      onChanged(organization);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to withdraw this source connection.",
      );
    } finally {
      setRemoving(null);
    }
  }

  return (
    <Card variant="panel" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow-strong">Attribution</p>
          <h2 className="mt-2 text-xl font-semibold text-foreground">
            Connected sources
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
            Keep source ownership visible while connecting the records this
            Organization is allowed to represent. Connections reference source
            records; they never copy or rewrite them.
          </p>
        </div>
        {canConnect ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => openForm()}
            disabled={saving || removing !== null}
          >
            {formOpen ? "Add another source" : "Connect a source"}
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="mt-5 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {sources.length === 0 ? (
        <EmptyState
          className="mt-6"
          size="sm"
          title="No source connections"
          description="Observed Jobs and Events keep their own source authority until an authorized steward connects a source here."
          variant={canConnect ? "default" : "permission"}
        />
      ) : (
        <ul className="mt-6 divide-y divide-border border-y border-border">
          {sources.map((source) => (
            <li
              key={source.id}
              className="flex flex-wrap items-start justify-between gap-4 py-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="font-medium text-foreground">
                    {source.sourceOwnerName}
                  </h3>
                  <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-foreground-tertiary">
                    {sourceStatusLabel(source.status)}
                  </span>
                </div>
                <a
                  className="mt-1 block truncate text-sm text-success underline decoration-success/30 underline-offset-4 hover:decoration-success"
                  href={source.canonicalUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.canonicalUrl}
                </a>
                <p className="mt-2 text-xs leading-5 text-foreground-tertiary">
                  {source.acquisitionMethod} ·{" "}
                  {source.supportedDomains.join(", ")}
                </p>
              </div>
              {canConnect && source.status !== "withdrawn" ? (
                <div className="flex shrink-0 gap-3">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => openForm(source)}
                    disabled={saving || removing !== null}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setRemoveTarget(source)}
                    disabled={saving || removing !== null}
                  >
                    Withdraw
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {formOpen && canConnect ? (
        <form
          className="mt-7 grid gap-5 border-t border-border pt-6"
          onSubmit={(event) => void saveSource(event)}
        >
          <div>
            <h3 className="text-base font-semibold text-foreground">
              {sources.some((source) => source.sourceId === form.sourceId)
                ? "Edit source connection"
                : "Connect a source"}
            </h3>
            <p className="mt-1 text-sm leading-6 text-foreground-secondary">
              The source owner and rights note are retained with the connection
              so later operators can understand why it is here.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field.Root>
              <Field.Label>Source identifier</Field.Label>
              <Input
                value={form.sourceId}
                onChange={(event) => updateForm("sourceId", event.target.value)}
                required
                maxLength={200}
                placeholder="source:operator-site"
                disabled={editingExisting}
              />
              <Field.Description>
                The stable identifier used by the source adapter.
              </Field.Description>
            </Field.Root>
            <Field.Root>
              <Field.Label>Canonical source URL</Field.Label>
              <Input
                type="url"
                value={form.canonicalUrl}
                onChange={(event) =>
                  updateForm("canonicalUrl", event.target.value)
                }
                required
                placeholder="https://operator.example"
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Source owner</Field.Label>
              <Input
                value={form.sourceOwnerName}
                onChange={(event) =>
                  updateForm("sourceOwnerName", event.target.value)
                }
                required
                maxLength={240}
                placeholder="Operator name"
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Acquisition method</Field.Label>
              <Input
                value={form.acquisitionMethod}
                onChange={(event) =>
                  updateForm("acquisitionMethod", event.target.value)
                }
                required
                maxLength={200}
                placeholder="Owner-provided URL"
              />
            </Field.Root>
          </div>
          <Field.Root>
            <Field.Label>Rights and attribution</Field.Label>
            <Textarea
              value={form.rights}
              onChange={(event) => updateForm("rights", event.target.value)}
              required
              maxLength={1_000}
              rows={3}
              placeholder="The source owner authorizes this connection for public references."
            />
          </Field.Root>
          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              Source domains
            </legend>
            <p className="mt-1 text-xs leading-5 text-foreground-tertiary">
              Choose only the record types this source actually supports.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
              {sourceDomains.map((domain) => (
                <Checkbox
                  key={domain.value}
                  id={`source-domain-${domain.value}`}
                  label={domain.label}
                  checked={form.supportedDomains.includes(domain.value)}
                  onCheckedChange={(checked) =>
                    toggleDomain(domain.value, checked === true)
                  }
                  className="min-h-11"
                />
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              status={saving ? "pending" : undefined}
              disabled={saving}
            >
              Save source connection
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={closeForm}
              disabled={saving}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open && removing === null) {
            setRemoveTarget(null);
          }
        }}
        title="Withdraw this source connection?"
        description="The connection will stop contributing to this Organization's public references. Source-owned Jobs and Events remain with their source owner."
        confirmLabel="Withdraw connection"
        destructive
        loading={removing !== null}
        onConfirm={() => {
          if (removeTarget) {
            setRemoving(removeTarget.sourceId);
            void disconnectSource(removeTarget.sourceId);
          }
        }}
      />
    </Card>
  );
}
