"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/getIdToken";
import {
  parseOrganizationRecord,
  organizationPublicProjectionSchema,
  type OrganizationPublicProjectionV1,
  type OrganizationRecordV1,
} from "@/organizations/contracts";

export interface OrganizationEditorNotice {
  readonly tone: "success" | "error" | "conflict";
  readonly message: string;
}

interface Props {
  readonly organization: OrganizationRecordV1;
  readonly role: "owner" | "steward";
  readonly permissions: readonly string[];
  readonly onPreviewed: (
    projection: OrganizationPublicProjectionV1 | null,
  ) => void;
  readonly onPublished: (
    organization: OrganizationRecordV1,
    projection: OrganizationPublicProjectionV1,
  ) => void;
  readonly onExport: () => Promise<void>;
  readonly notice: OrganizationEditorNotice | null;
  readonly onConflict: () => void;
}

const errorResponseSchema = z.object({ error: z.string().optional() });
const previewResponseSchema = z.object({
  projection: organizationPublicProjectionSchema,
});
const publishResponseSchema = z.object({
  organization: z.unknown(),
  projection: organizationPublicProjectionSchema,
});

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
    const result = errorResponseSchema.safeParse(await response.json());
    return result.success ? (result.data.error ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

export function OrganizationEditor({
  organization,
  role,
  permissions,
  onPreviewed,
  onPublished,
  onExport,
  notice,
  onConflict,
}: Props) {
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
  const [previewedDraft, setPreviewedDraft] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(organization.displayName);
    setAliases(organization.aliases.join("\n"));
    setWebsite(organization.canonicalWebsite ?? "");
    setDescription(organization.authoredDescription ?? "");
    setPreviewedDraft(null);
  }, [organization]);

  const canExport = permissions.includes("export");
  const canPublish = organization.lifecycle === "active";

  function draftCommand() {
    return {
      schemaVersion: 1 as const,
      expectedRevision: organization.revision,
      reason,
      displayName,
      aliases: splitValues(aliases),
      canonicalWebsite: website.trim() || null,
      authoredDescription: description.trim() || null,
    };
  }

  function draftFingerprint(): string {
    return JSON.stringify(draftCommand());
  }

  function invalidatePreview(): void {
    setPreviewedDraft(null);
    onPreviewed(null);
  }

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
        body: JSON.stringify(draftCommand()),
      });
      if (!response.ok) {
        const message = await responseError(
          response,
          "Unable to preview this public revision.",
        );
        if (response.status === 409) {
          onConflict();
        }
        throw new Error(message);
      }
      const body = previewResponseSchema.parse(await response.json());
      onPreviewed(body.projection);
      setPreviewedDraft(draftFingerprint());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to preview this public revision.",
      );
    } finally {
      setPreviewing(false);
    }
  }

  async function publish() {
    if (previewedDraft !== draftFingerprint()) {
      setError("Preview the current draft before publishing it.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your session has expired. Sign in again.");
      }
      const response = await fetch(`${managePath(organization.id)}/publish`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(draftCommand()),
      });
      if (!response.ok) {
        const message = await responseError(
          response,
          "Unable to publish Organization fields.",
        );
        if (response.status === 409) {
          onConflict();
        }
        throw new Error(message);
      }
      const body = publishResponseSchema.parse(await response.json());
      onPublished(parseOrganizationRecord(body.organization), body.projection);
      setPreviewedDraft(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to publish Organization fields.",
      );
    } finally {
      setSaving(false);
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
    <div className="grid gap-5">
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
          onSubmit={(event) => void preview(event)}
        >
          <Field.Root>
            <Field.Label>Display name</Field.Label>
            <Input
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                invalidatePreview();
              }}
              required
              maxLength={240}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>Aliases</Field.Label>
            <Textarea
              value={aliases}
              onChange={(event) => {
                setAliases(event.target.value);
                invalidatePreview();
              }}
              rows={3}
            />
            <Field.Description>
              One alias per line; aliases never replace the canonical display
              name.
            </Field.Description>
          </Field.Root>
          <Field.Root>
            <Field.Label>Canonical website</Field.Label>
            <Input
              type="url"
              value={website}
              onChange={(event) => {
                setWebsite(event.target.value);
                invalidatePreview();
              }}
              placeholder="https://example.org"
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>Authored description</Field.Label>
            <Textarea
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                invalidatePreview();
              }}
              maxLength={4_000}
              rows={5}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>Change note</Field.Label>
            <Input
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                invalidatePreview();
              }}
              required
              maxLength={500}
            />
            <Field.Description>
              Stored with the revision so later stewards can understand the
              edit.
            </Field.Description>
          </Field.Root>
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
              status={previewing ? "pending" : undefined}
              disabled={!canPublish || !displayName.trim() || !reason.trim()}
            >
              Preview public revision
            </Button>
            <Button
              type="button"
              status={saving ? "pending" : undefined}
              disabled={
                !canPublish || previewedDraft !== draftFingerprint() || saving
              }
              onClick={() => void publish()}
            >
              Publish reviewed revision
            </Button>
          </div>
          <p className="text-xs leading-5 text-foreground-tertiary">
            {canPublish
              ? "Preview compiles this unsaved draft with the current source-owned records. Publication remains unavailable until that exact draft has been reviewed."
              : "This Organization is not public. Its private record remains manageable, but preview and publication are unavailable."}
          </p>
        </form>
      </Card>

      <details className="rounded-card border border-border px-5 py-4">
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Data and portability
        </summary>
        <div className="mt-4 border-t border-border pt-4">
          <p className="max-w-2xl text-sm leading-6 text-foreground-secondary">
            An owner export includes the private Organization record, current
            grants, and source connections. Exporting never changes the record.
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
        </div>
      </details>
    </div>
  );
}
