"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import {
  embedConfigurationSchema,
  type EmbedConfigurationV1,
} from "@/embeds/contracts";
import { getIdToken } from "@/lib/http/getIdToken";

const settingsSchema = z.object({
  organizationId: z.string(),
  revision: z.number().int().nonnegative(),
  configuration: embedConfigurationSchema.nullable(),
});
const errorSchema = z.object({ error: z.string().optional() });

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

interface Settings {
  readonly organizationId: string;
  readonly revision: number;
  readonly configuration: EmbedConfigurationV1 | null;
}

export function OrganizationEmbedSettings({
  organizationId,
  organizationSlug,
  organizationName,
  organizationRevision,
}: {
  readonly organizationId: string;
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly organizationRevision: number;
}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [origins, setOrigins] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [siteOrigin, setSiteOrigin] = useState("");
  const endpoint = `/api/manage/organizations/${encodeURIComponent(organizationId)}/embed`;

  useEffect(() => {
    const controller = new AbortController();
    setSettings(null);
    setError(null);
    setNotice(null);
    setSiteOrigin(window.location.origin);
    async function load() {
      try {
        const token = await getIdToken();
        if (!token) {
          throw new Error("Sign in again to manage your website settings.");
        }
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(
            "Website settings could not be loaded. Check your access and try again.",
          );
        }
        const next = settingsSchema.parse(await response.json());
        if (controller.signal.aborted) {
          return;
        }
        setSettings(next);
        setOrigins(next.configuration?.allowedOrigins.join("\n") ?? "");
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Website settings could not be loaded.",
          );
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [endpoint, organizationRevision, retry]);

  async function save(enabled: boolean) {
    if (!settings || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Sign in again to manage your website settings.");
      }
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedOrganizationRevision: settings.revision,
          expectedUpdatedAt: settings.configuration?.updatedAt ?? null,
          enabled,
          allowedOrigins: enabled
            ? origins
                .split(/\n|,/u)
                .map((value) => value.trim())
                .filter(Boolean)
            : (settings.configuration?.allowedOrigins ?? []),
          theme: settings.configuration?.theme ?? "system",
        }),
      });
      if (!response.ok) {
        const failure = errorSchema.safeParse(await response.json());
        throw new Error(
          failure.success
            ? (failure.data.error ?? "Website settings could not be saved.")
            : "Website settings could not be saved.",
        );
      }
      const next = settingsSchema.parse(await response.json());
      setSettings(next);
      setOrigins(next.configuration?.allowedOrigins.join("\n") ?? "");
      setNotice(
        enabled
          ? "Website embed enabled. Copy the code into your website."
          : "Website embed disabled. Installed copies can no longer load your information.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Website settings could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(true);
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(snippet);
      setNotice("Embed code copied.");
    } catch {
      setError("Copy is unavailable. Select the code above and copy it.");
    }
  }

  const enabled =
    settings?.configuration !== null &&
    settings?.configuration !== undefined &&
    settings.configuration.revokedAt === null;
  // The plain link under the frame is what search engines credit; a link
  // inside an iframe counts for nothing.
  const snippet = `<iframe src="${siteOrigin}/embed/organizations/${encodeURIComponent(organizationId)}" title="Organization information" loading="lazy" style="width:100%;min-height:480px;border:0"></iframe>
<p style="margin:8px 0 0;font:13px/1.4 system-ui,sans-serif"><a href="${siteOrigin}/organizations/${encodeURIComponent(organizationSlug)}">${escapeHtml(organizationName)} jobs and events on Buffalo Projects</a></p>`;

  return (
    <section
      className="border-t border-[var(--bp-border)] py-8"
      aria-labelledby="organization-website-title"
    >
      <h2
        id="organization-website-title"
        className="text-xl font-semibold tracking-tight"
      >
        On your website
      </h2>
      <p className="mt-2 max-w-prose text-sm leading-6 text-[var(--bp-text-muted)]">
        Show your published information and related activity on your own site.
        Changes you publish here appear there too. Your website and
        participation process stay yours.
      </p>
      {error ? (
        <div className="mt-4" role="alert">
          <p className="text-sm text-[var(--bp-text)]">{error}</p>
          <Button
            className="mt-2"
            variant="secondary"
            size="sm"
            onClick={() => setRetry((value) => value + 1)}
            disabled={busy}
          >
            Reload website settings
          </Button>
        </div>
      ) : null}
      {notice ? (
        <p className="mt-4 text-sm" role="status">
          {notice}
        </p>
      ) : null}
      {!settings && !error ? (
        <p className="mt-4 text-sm text-[var(--bp-text-muted)]" role="status">
          Loading website settings…
        </p>
      ) : null}
      {settings ? (
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <Field.Root>
            <Field.Label>Websites that can display this embed</Field.Label>
            <Textarea
              value={origins}
              onChange={(event) => setOrigins(event.target.value)}
              placeholder="https://your-organization.org"
              rows={3}
              disabled={busy}
            />
            <Field.Description>
              Use one HTTPS website per line, without a page path. Include www
              separately if your site uses it.
            </Field.Description>
          </Field.Root>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy || !origins.trim()}>
              {busy
                ? "Saving…"
                : enabled
                  ? "Update websites"
                  : "Enable website embed"}
            </Button>
            {enabled ? (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void save(false)}
              >
                Disable embed
              </Button>
            ) : null}
          </div>
          {enabled ? (
            <div className="border-t border-[var(--bp-border)] pt-4">
              <p className="text-sm text-[var(--bp-text-muted)]">
                Add this code to your website. Only published Organization
                information can appear.
              </p>
              <Textarea
                aria-label="Website embed code"
                className="mt-3 font-mono text-xs"
                value={snippet}
                readOnly
                rows={4}
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => void copyCode()}
              >
                Copy embed code
              </Button>
            </div>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
