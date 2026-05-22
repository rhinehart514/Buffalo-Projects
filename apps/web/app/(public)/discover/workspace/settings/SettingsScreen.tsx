"use client";

import { KeyRound, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button, Surface } from "@/components/ui-next";

interface DiscoveryOrg {
  name: string;
  type: string;
  domain: string;
  verified: boolean;
  apiKeyPrefix: string;
  mcpEnabled: boolean;
  plan: "free" | "pro" | "enterprise";
  queryCount: number;
  queryLimit: number;
  primaryContact: {
    email: string;
    name: string;
  };
}

export function DiscoveryWorkspaceSettingsScreen() {
  const [apiKey, setApiKey] = useState("");
  const [org, setOrg] = useState<DiscoveryOrg | null>(null);
  const [newKey, setNewKey] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    const storedKey =
      window.localStorage.getItem("buffalo_discover_api_key") ?? "";
    setApiKey(storedKey);
    if (!storedKey) {
      setLoading(false);
      return;
    }

    void fetch("/api/discover/org/me", {
      headers: { Authorization: `Bearer ${storedKey}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Could not load org");
        }
        return (await res.json()) as { org: DiscoveryOrg };
      })
      .then((data) => setOrg(data.org))
      .catch(() => setMessage("Could not load organization settings."))
      .finally(() => setLoading(false));
  }, []);

  const regenerateKey = async () => {
    if (!apiKey) {
      setMessage("Paste an API key in the workspace first.");
      return;
    }

    setRegenerating(true);
    setMessage(null);
    try {
      const res = await fetch("/api/discover/org/api-key", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) {
        throw new Error("Could not regenerate key");
      }
      const data = (await res.json()) as { apiKey: string };
      window.localStorage.setItem("buffalo_discover_api_key", data.apiKey);
      setApiKey(data.apiKey);
      setNewKey(data.apiKey);
      setMessage("API key regenerated. Store the new key now.");
    } catch {
      setMessage("Could not regenerate the API key right now.");
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-[920px] px-6 py-10">
        <Link
          href="/discover/workspace"
          className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
        >
          Back to workspace
        </Link>

        <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[32px] font-semibold tracking-normal text-foreground">
              Discovery settings
            </h1>
            <p className="mt-2 text-[15px] text-foreground-secondary">
              Manage organization access, MCP keys, usage, and billing status.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            leftIcon={<RefreshCw size={16} />}
            disabled={regenerating}
            onClick={() => {
              void regenerateKey();
            }}
          >
            {regenerating ? "Regenerating..." : "Regenerate key"}
          </Button>
        </div>

        {message && (
          <Surface
            variant="accent"
            radius="lg"
            padding="md"
            className="mt-6 text-[13px] text-foreground-secondary"
          >
            {message}
          </Surface>
        )}

        {!apiKey && !loading ? (
          <Surface variant="panel" radius="lg" padding="xl" className="mt-8">
            <h2 className="text-[17px] font-semibold text-foreground">
              Open your discovery workspace first.
            </h2>
            <p className="mt-2 text-[14px] text-foreground-secondary">
              Add your API key there, then return to settings.
            </p>
            <Button asChild className="mt-5">
              <Link href="/discover/workspace">Open workspace</Link>
            </Button>
          </Surface>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Surface as="section" variant="panel" radius="lg" padding="lg">
              <h2 className="text-[16px] font-semibold text-foreground">
                Organization
              </h2>
              <div className="mt-4 flex flex-col gap-3 text-[13px]">
                <p className="text-foreground-secondary">
                  Name:{" "}
                  <span className="font-medium text-foreground">
                    {org?.name ?? "Loading..."}
                  </span>
                </p>
                <p className="text-foreground-secondary">
                  Type:{" "}
                  <span className="font-medium text-foreground">
                    {org?.type ?? "Loading..."}
                  </span>
                </p>
                <p className="text-foreground-secondary">
                  Domain:{" "}
                  <span className="font-medium text-foreground">
                    {org?.domain ?? "Loading..."}
                  </span>
                </p>
                <p className="text-foreground-secondary">
                  Verification:{" "}
                  <span className="font-medium text-foreground">
                    {org?.verified ? "Verified" : "Pending review"}
                  </span>
                </p>
              </div>
            </Surface>

            <Surface as="section" variant="panel" radius="lg" padding="lg">
              <div className="flex items-center gap-2">
                <KeyRound
                  size={17}
                  strokeWidth={1.6}
                  className="text-foreground-secondary"
                />
                <h2 className="text-[16px] font-semibold text-foreground">
                  API and MCP
                </h2>
              </div>
              <div className="mt-4 flex flex-col gap-3 text-[13px]">
                <p className="text-foreground-secondary">
                  Key prefix:{" "}
                  <span className="font-medium text-foreground">
                    {org?.apiKeyPrefix ?? "Loading..."}
                  </span>
                </p>
                <p className="text-foreground-secondary">
                  MCP access:{" "}
                  <span className="font-medium text-foreground">
                    {org?.mcpEnabled ? "Enabled" : "Available with API key"}
                  </span>
                </p>
                {newKey && (
                  <Surface variant="solid" radius="md" padding="md">
                    <p className="text-[12px] font-medium text-foreground-secondary">
                      New API key
                    </p>
                    <code className="mt-1 block break-all text-[12px] text-foreground">
                      {newKey}
                    </code>
                  </Surface>
                )}
              </div>
            </Surface>

            <Surface
              as="section"
              variant="panel"
              radius="lg"
              padding="lg"
              className="md:col-span-2"
            >
              <h2 className="text-[16px] font-semibold text-foreground">
                Billing and usage
              </h2>
              <div className="mt-4 grid gap-3 text-[13px] md:grid-cols-3">
                <Surface variant="solid" radius="md" padding="md">
                  <p className="text-foreground-secondary">Plan</p>
                  <p className="mt-1 font-semibold text-foreground">
                    {org?.plan ?? "free"}
                  </p>
                </Surface>
                <Surface variant="solid" radius="md" padding="md">
                  <p className="text-foreground-secondary">Queries used</p>
                  <p className="mt-1 font-semibold text-foreground">
                    {org?.queryCount ?? 0}
                  </p>
                </Surface>
                <Surface variant="solid" radius="md" padding="md">
                  <p className="text-foreground-secondary">Monthly limit</p>
                  <p className="mt-1 font-semibold text-foreground">
                    {org?.queryLimit ?? 100}
                  </p>
                </Surface>
              </div>
            </Surface>
          </div>
        )}
      </div>
    </div>
  );
}
