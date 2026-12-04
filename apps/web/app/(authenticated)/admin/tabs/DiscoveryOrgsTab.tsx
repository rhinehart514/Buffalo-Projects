"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import {
  ADMIN_ROW_CLASS,
  AdminSection,
  AdminStatus,
} from "../components/AdminAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
import { Select } from "@/components/ui/Select";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { organizationMark } from "@/organizations/marks";
import { logger } from "@/utils/logger";

const discoveryOrgSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  domain: z.string().nullable(),
  verified: z.boolean(),
  mcpEnabled: z.boolean(),
  queryCount: z.number(),
  queryLimit: z.number(),
  queryWindowDays: z.number(),
  queryWindowStartedAt: z.string().nullable(),
  apiKeyPrefix: z.string().nullable(),
});
type DiscoveryOrgRecord = z.infer<typeof discoveryOrgSchema>;
const orgResponseSchema = z.object({ org: discoveryOrgSchema });
const createdOrgResponseSchema = orgResponseSchema.extend({
  apiKey: z.string(),
});
const keyResponseSchema = z.object({
  apiKey: z.string(),
  apiKeyPrefix: z.string(),
});
const errorResponseSchema = z.object({ error: z.string() });

/** How much of a partner's rolling allowance is spent, as a thin bar. */
function QuotaMeter({ used, limit }: { used: number; limit: number }) {
  const share = limit > 0 ? Math.min(1, used / limit) : 0;
  return (
    <span
      role="meter"
      aria-label="Queries used"
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={used}
      className="my-1 block h-1 w-48 max-w-full overflow-hidden rounded-full bg-heat-0"
    >
      <span
        className={cn(
          "block h-full rounded-full",
          share >= 0.9 ? "bg-warn" : "bg-heat-3",
        )}
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

async function adminRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  getToken: typeof getIdToken,
  init?: RequestInit,
): Promise<T> {
  const idToken = await getToken();
  if (!idToken) {
    throw new Error("Your session expired. Sign in again.");
  }
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${idToken}`);
  if (init?.body) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = errorResponseSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "The request failed.");
  }
  return schema.parse(payload);
}

export function DiscoveryOrgsTab({
  getToken = getIdToken,
}: {
  getToken?: typeof getIdToken;
}) {
  const [orgs, setOrgs] = useState<DiscoveryOrgRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedKey, setIssuedKey] = useState<string | null>(null);
  const [pendingReissue, setPendingReissue] =
    useState<DiscoveryOrgRecord | null>(null);
  const [reissueLoading, setReissueLoading] = useState(false);
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [type, setType] = useState("recruiter");
  const [queryLimit, setQueryLimit] = useState("100");

  const loadOrgs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await adminRequest(
        "/api/admin/discovery-orgs",
        z.object({ orgs: z.array(discoveryOrgSchema) }),
        getToken,
      );
      const loadedOrgs = payload.orgs;
      setOrgs(loadedOrgs);
      setLimitDrafts(
        Object.fromEntries(
          loadedOrgs.map((org) => [org.id, String(org.queryLimit)]),
        ),
      );
    } catch (requestError) {
      logger.error("Failed to load Discovery organizations:", requestError);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load Discovery organizations.",
      );
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadOrgs();
  }, [loadOrgs]);

  async function createOrg(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setIssuedKey(null);
    try {
      const payload = await adminRequest(
        "/api/admin/discovery-orgs",
        createdOrgResponseSchema,
        getToken,
        {
          method: "POST",
          body: JSON.stringify({
            name,
            domain: domain || undefined,
            type,
            queryLimit: Number(queryLimit),
          }),
        },
      );
      const org = payload.org;
      setOrgs((current) =>
        [...current, org].sort((left, right) =>
          left.name.localeCompare(right.name),
        ),
      );
      setIssuedKey(payload.apiKey);
      setLimitDrafts((current) => ({
        ...current,
        [org.id]: String(org.queryLimit),
      }));
      setName("");
      setDomain("");
      say({
        look: "toast",
        tone: "done",
        text: `${org.name} can now connect to Discovery MCP`,
        irreversible: true,
      });
    } catch (requestError) {
      say({
        look: "toast",
        tone: "failed",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Could not create the organization.",
        irreversible: true,
      });
    } finally {
      setSaving(false);
    }
  }

  async function updateOrg(
    org: DiscoveryOrgRecord,
    patch: Record<string, boolean | number>,
    successMessage: string,
  ) {
    try {
      const payload = await adminRequest(
        `/api/admin/discovery-orgs/${encodeURIComponent(org.id)}`,
        orgResponseSchema,
        getToken,
        { method: "PATCH", body: JSON.stringify(patch) },
      );
      const updated = payload.org;
      setOrgs((current) =>
        current.map((candidate) =>
          candidate.id === updated.id ? updated : candidate,
        ),
      );
      say({
        look: "toast",
        tone: "done",
        text: successMessage,
        irreversible: true,
      });
    } catch (requestError) {
      say({
        look: "toast",
        tone: "failed",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Could not update the organization.",
        irreversible: true,
      });
    }
  }

  async function reissueKey(org: DiscoveryOrgRecord) {
    setReissueLoading(true);
    try {
      const payload = await adminRequest(
        `/api/admin/discovery-orgs/${encodeURIComponent(org.id)}/key`,
        keyResponseSchema,
        getToken,
        { method: "POST" },
      );
      setIssuedKey(payload.apiKey);
      setOrgs((current) =>
        current.map((candidate) =>
          candidate.id === org.id
            ? {
                ...candidate,
                apiKeyPrefix: payload.apiKeyPrefix,
              }
            : candidate,
        ),
      );
      say({
        look: "toast",
        tone: "done",
        text: `Issued a new key for ${org.name}`,
        irreversible: true,
      });
    } catch (requestError) {
      say({
        look: "toast",
        tone: "failed",
        text:
          requestError instanceof Error
            ? requestError.message
            : "Could not issue a new key.",
        irreversible: true,
      });
    } finally {
      setReissueLoading(false);
      setPendingReissue(null);
    }
  }

  async function copyIssuedKey() {
    if (!issuedKey) {
      return;
    }
    try {
      await navigator.clipboard.writeText(issuedKey);
      say({
        look: "toast",
        tone: "done",
        text: "Key copied",
        irreversible: true,
      });
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Could not copy the key. Select and copy it manually.",
        irreversible: true,
      });
    }
  }

  return (
    <>
      <AdminSection
        id="discovery-org-list-title"
        title="Connected partners"
        count={loading || error ? undefined : orgs.length}
        busy={loading}
      >
        {loading ? (
          <AdminStatus kind="loading">Loading organizations…</AdminStatus>
        ) : error ? (
          <AdminStatus kind="error" onRetry={() => void loadOrgs()}>
            {error}
          </AdminStatus>
        ) : orgs.length === 0 ? (
          <AdminStatus kind="empty">
            No Discovery organizations yet.
          </AdminStatus>
        ) : (
          <ul className="border-t border-line">
            {orgs.map((org) => (
              <li key={org.id} className={ADMIN_ROW_CLASS}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <Mark
                      name={org.name}
                      src={organizationMark(org.name)?.src}
                    />
                    <div className="grid min-w-0 gap-0.5">
                      <h3 className="font-medium">{org.name}</h3>
                      <p className="text-body text-ink-2">
                        {org.type} · {org.apiKeyPrefix ?? "No key"} ·{" "}
                        {org.queryCount.toLocaleString()} of{" "}
                        {org.queryLimit.toLocaleString()} queries
                      </p>
                      <QuotaMeter
                        used={org.queryCount}
                        limit={org.queryLimit}
                      />
                      <p className="text-meta text-ink-3">
                        {org.mcpEnabled && org.verified
                          ? "Active"
                          : "Access paused"}{" "}
                        · Resets every {org.queryWindowDays} days
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <label
                      className="grid gap-1 text-meta font-medium"
                      htmlFor={`query-limit-${org.id}`}
                    >
                      Query limit
                      <Input
                        id={`query-limit-${org.id}`}
                        className="w-28"
                        type="number"
                        min={1}
                        max={1_000_000}
                        value={limitDrafts[org.id] ?? String(org.queryLimit)}
                        onChange={(event) =>
                          setLimitDrafts((current) => ({
                            ...current,
                            [org.id]: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        !Number.isInteger(Number(limitDrafts[org.id])) ||
                        Number(limitDrafts[org.id]) < 1 ||
                        Number(limitDrafts[org.id]) > 1_000_000 ||
                        Number(limitDrafts[org.id]) === org.queryLimit
                      }
                      onClick={() =>
                        void updateOrg(
                          org,
                          { queryLimit: Number(limitDrafts[org.id]) },
                          `Updated ${org.name}'s query limit`,
                        )
                      }
                    >
                      Save limit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void updateOrg(
                          org,
                          { mcpEnabled: !org.mcpEnabled },
                          org.mcpEnabled
                            ? "MCP access paused"
                            : "MCP access enabled",
                        )
                      }
                    >
                      {org.mcpEnabled ? "Pause access" : "Enable access"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void updateOrg(org, { resetQuota: true }, "Quota reset")
                      }
                    >
                      Reset quota
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPendingReissue(org)}
                    >
                      Replace key
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>

      <AdminSection
        id="discovery-org-title"
        title="Add a partner"
        note="Creates a verified partner and issues its connection key."
      >
        <form
          className="grid max-w-4xl gap-4 md:grid-cols-2"
          onSubmit={(event) => void createOrg(event)}
        >
          <label
            className="grid content-start gap-2 text-body font-medium"
            htmlFor="org-name"
          >
            Organization name
            <Input
              id="org-name"
              value={name}
              required
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label
            className="grid content-start gap-2 text-body font-medium"
            htmlFor="org-domain"
          >
            <span>
              Domain <span className="font-normal text-ink-3">Optional</span>
            </span>
            <Input
              id="org-domain"
              value={domain}
              maxLength={253}
              placeholder="example.org"
              onChange={(event) => setDomain(event.target.value)}
            />
          </label>
          <label
            className="grid content-start gap-2 text-body font-medium"
            htmlFor="org-type"
          >
            Partner type
            <Select.Root
              value={type}
              onValueChange={(value) => setType(value ?? "other")}
              items={{
                recruiter: "Recruiter",
                accelerator: "Accelerator",
                investor: "Investor",
                grant: "Grant maker",
                mentor: "Mentor",
                other: "Other",
              }}
            >
              <Select.Trigger id="org-type">
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="recruiter">Recruiter</Select.Item>
                    <Select.Item value="accelerator">Accelerator</Select.Item>
                    <Select.Item value="investor">Investor</Select.Item>
                    <Select.Item value="grant">Grant maker</Select.Item>
                    <Select.Item value="mentor">Mentor</Select.Item>
                    <Select.Item value="other">Other</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </label>
          <label
            className="grid content-start gap-2 text-body font-medium"
            htmlFor="org-limit"
          >
            Queries every 30 days
            <Input
              id="org-limit"
              type="number"
              min={1}
              max={1_000_000}
              value={queryLimit}
              required
              onChange={(event) => setQueryLimit(event.target.value)}
            />
          </label>
          <div className="md:col-span-2">
            <Button type="submit" status={saving ? "pending" : "idle"}>
              Create organization and issue key
            </Button>
          </div>
        </form>

        {issuedKey ? (
          <div
            className="mt-6 max-w-4xl rounded-well border border-line bg-well p-4"
            role="status"
          >
            <p className="text-body font-medium">Copy this key now</p>
            <p className="mt-1 text-body text-ink-2">
              It is stored only as a hash and will not be shown again.
            </p>
            <code className="mt-3 block overflow-x-auto rounded-control bg-canvas p-3 text-meta">
              {issuedKey}
            </code>
            <Button
              className="mt-3"
              variant="outline"
              size="sm"
              onClick={() => void copyIssuedKey()}
            >
              Copy key
            </Button>
          </div>
        ) : null}
      </AdminSection>

      <ConfirmDialog
        open={pendingReissue !== null}
        onOpenChange={(open) => {
          if (!open && !reissueLoading) {
            setPendingReissue(null);
          }
        }}
        title={
          pendingReissue
            ? `Replace ${pendingReissue.name}'s key?`
            : "Replace key?"
        }
        description="The current key will stop working immediately. Share the replacement with the partner after copying it."
        confirmLabel="Replace key"
        destructive
        loading={reissueLoading}
        onConfirm={() => {
          if (pendingReissue) {
            void reissueKey(pendingReissue);
          }
        }}
      />
    </>
  );
}
