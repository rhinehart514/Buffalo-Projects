"use client";

import { KeyRound, RefreshCw, Search, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui-next";

interface DiscoveryOrg {
  id: string;
  name: string;
  type: string;
  plan: string;
  queryCount: number;
  queryLimit: number;
  apiKeyPrefix: string;
}

interface SavedSearch {
  id: string;
  name?: string;
  query: string;
  resultCount: number;
}

interface SavedBuilder {
  id: string;
  builderId: string;
  notes?: string;
}

interface ContactRequest {
  id: string;
  builderId: string;
  message: string;
  status: string;
}

function authHeaders(apiKey: string) {
  return { Authorization: `Bearer ${apiKey}` };
}

export function DiscoverWorkspaceScreen() {
  const [apiKey, setApiKey] = useState("");
  const [inputKey, setInputKey] = useState("");
  const [org, setOrg] = useState<DiscoveryOrg | null>(null);
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [builders, setBuilders] = useState<SavedBuilder[]>([]);
  const [contacts, setContacts] = useState<ContactRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [newKey, setNewKey] = useState("");

  useEffect(() => {
    const stored =
      window.localStorage.getItem("buffalo_discover_api_key") ?? "";
    setApiKey(stored);
    setInputKey(stored);
  }, []);

  useEffect(() => {
    if (!apiKey) {
      return;
    }
    setLoading(true);
    void Promise.all([
      fetch("/api/discover/org/me", { headers: authHeaders(apiKey) }),
      fetch("/api/discover/org/searches", { headers: authHeaders(apiKey) }),
      fetch("/api/discover/org/builders", { headers: authHeaders(apiKey) }),
      fetch("/api/discover/contact", { headers: authHeaders(apiKey) }),
    ])
      .then(async ([orgRes, searchesRes, buildersRes, contactsRes]) => {
        if (orgRes.ok) {
          const data = (await orgRes.json()) as { org: DiscoveryOrg };
          setOrg(data.org);
        }
        if (searchesRes.ok) {
          const data = (await searchesRes.json()) as {
            searches: SavedSearch[];
          };
          setSearches(data.searches ?? []);
        }
        if (buildersRes.ok) {
          const data = (await buildersRes.json()) as {
            builders: SavedBuilder[];
          };
          setBuilders(data.builders ?? []);
        }
        if (contactsRes.ok) {
          const data = (await contactsRes.json()) as {
            requests: ContactRequest[];
          };
          setContacts(data.requests ?? []);
        }
      })
      .finally(() => setLoading(false));
  }, [apiKey]);

  const regenerateKey = async () => {
    if (!apiKey) {
      return;
    }
    const res = await fetch("/api/discover/org/api-key", {
      method: "POST",
      headers: authHeaders(apiKey),
    });
    if (!res.ok) {
      return;
    }
    const data = (await res.json()) as { apiKey: string };
    window.localStorage.setItem("buffalo_discover_api_key", data.apiKey);
    setApiKey(data.apiKey);
    setInputKey(data.apiKey);
    setNewKey(data.apiKey);
  };

  if (!apiKey) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-background px-6 py-16">
        <div className="mx-auto max-w-[620px] rounded-[24px] border border-glass-border bg-glass-fill p-8">
          <h1 className="text-[30px] font-semibold text-foreground">
            Open your discovery workspace
          </h1>
          <p className="mt-2 text-[14px] leading-6 text-foreground-secondary">
            Paste the API key you received during organization signup.
          </p>
          <input
            value={inputKey}
            onChange={(event) => setInputKey(event.target.value)}
            className="mt-5 h-11 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
            placeholder="bd_live_..."
          />
          <div className="mt-5 flex items-center justify-between gap-3">
            <Link
              href="/discover/signup"
              className="text-[13px] text-foreground-secondary hover:text-foreground"
            >
              Need access?
            </Link>
            <Button
              type="button"
              onClick={() => {
                window.localStorage.setItem(
                  "buffalo_discover_api_key",
                  inputKey.trim(),
                );
                setApiKey(inputKey.trim());
              }}
            >
              Continue
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-[1040px] px-6 py-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <Link
              href="/discover"
              className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
            >
              Back to discovery
            </Link>
            <h1 className="mt-4 text-[34px] font-semibold tracking-[-0.02em] text-foreground">
              {org?.name ?? "Discovery workspace"}
            </h1>
            <p className="mt-1 text-[14px] text-foreground-secondary">
              {org ? `${org.type} · ${org.plan} plan` : "Loading access..."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link href="/discover/workspace/settings">Settings</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/discover/results">New search</Link>
            </Button>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-[20px] border border-glass-border bg-glass-fill p-5">
            <Search size={18} strokeWidth={1.6} className="text-primary" />
            <p className="mt-4 text-[28px] font-semibold text-foreground">
              {searches.length}
            </p>
            <p className="text-[13px] text-foreground-secondary">
              Saved searches
            </p>
          </div>
          <div className="rounded-[20px] border border-glass-border bg-glass-fill p-5">
            <UserRoundCheck
              size={18}
              strokeWidth={1.6}
              className="text-primary"
            />
            <p className="mt-4 text-[28px] font-semibold text-foreground">
              {builders.length}
            </p>
            <p className="text-[13px] text-foreground-secondary">
              Saved builders
            </p>
          </div>
          <div className="rounded-[20px] border border-glass-border bg-glass-fill p-5">
            <KeyRound size={18} strokeWidth={1.6} className="text-primary" />
            <p className="mt-4 text-[28px] font-semibold text-foreground">
              {org ? `${org.queryCount}/${org.queryLimit}` : "--"}
            </p>
            <p className="text-[13px] text-foreground-secondary">
              Monthly queries
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-[20px] border border-glass-border bg-glass-fill p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-[17px] font-semibold text-foreground">
                API access
              </h2>
              <p className="mt-1 text-[13px] text-foreground-secondary">
                MCP endpoint: /api/mcp
              </p>
              <p className="mt-2 text-[13px] text-foreground">
                Key prefix: {org?.apiKeyPrefix ?? apiKey.slice(0, 12)}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              leftIcon={<RefreshCw size={16} />}
              onClick={() => void regenerateKey()}
            >
              Regenerate
            </Button>
          </div>
          {newKey && (
            <code className="mt-4 block break-all rounded-panel border border-divider bg-background p-3 text-[12px] text-foreground">
              {newKey}
            </code>
          )}
        </section>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="rounded-[20px] border border-glass-border bg-glass-fill p-5">
            <h2 className="text-[17px] font-semibold text-foreground">
              Saved searches
            </h2>
            <div className="mt-4 space-y-3">
              {loading && (
                <p className="text-[13px] text-foreground-secondary">
                  Loading...
                </p>
              )}
              {!loading && searches.length === 0 && (
                <p className="text-[13px] text-foreground-secondary">
                  No saved searches yet.
                </p>
              )}
              {searches.map((search) => (
                <div
                  key={search.id}
                  className="rounded-panel border border-divider bg-background p-3"
                >
                  <p className="text-[14px] font-medium text-foreground">
                    {search.name ?? search.query}
                  </p>
                  <p className="mt-1 text-[12px] text-foreground-secondary">
                    {search.resultCount} matches
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[20px] border border-glass-border bg-glass-fill p-5">
            <h2 className="text-[17px] font-semibold text-foreground">
              Contact requests
            </h2>
            <div className="mt-4 space-y-3">
              {!loading && contacts.length === 0 && (
                <p className="text-[13px] text-foreground-secondary">
                  No contact requests sent yet.
                </p>
              )}
              {contacts.map((request) => (
                <div
                  key={request.id}
                  className="rounded-panel border border-divider bg-background p-3"
                >
                  <p className="text-[14px] font-medium text-foreground">
                    Builder {request.builderId}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[12px] text-foreground-secondary">
                    {request.message}
                  </p>
                  <p className="mt-2 text-[12px] text-primary">
                    {request.status}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
