"use client";

import {
  ArrowRight,
  Bookmark,
  KeyRound,
  Mail,
  RefreshCw,
  Search,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Badge, Button, EmptyState, Surface } from "@/components/ui-next";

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
  builderName?: string;
  builderHandle?: string;
  builderOneLiner?: string;
}

interface ContactRequest {
  id: string;
  builderId: string;
  message: string;
  status: string;
  builderName?: string;
  builderHandle?: string;
  createdAt?: string;
}

function authHeaders(apiKey: string) {
  return { Authorization: `Bearer ${apiKey}` };
}

function statusVariant(status: string) {
  const s = status.toLowerCase();
  if (s.includes("sent") || s.includes("pending")) {
    return "secondary" as const;
  }
  if (
    s.includes("reply") ||
    s.includes("accepted") ||
    s.includes("connected")
  ) {
    return "success" as const;
  }
  if (s.includes("decline") || s.includes("blocked")) {
    return "destructive" as const;
  }
  return "outline" as const;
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
  const [showKey, setShowKey] = useState(false);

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
    setShowKey(true);
  };

  const queryPercent = useMemo(() => {
    if (!org || !org.queryLimit) {
      return 0;
    }
    return Math.min(100, Math.round((org.queryCount / org.queryLimit) * 100));
  }, [org]);

  // ────────────────────────  API key gate  ──────────────────────── //
  if (!apiKey) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-background">
        <div className="mx-auto max-w-[560px] px-5 py-20 md:px-8">
          <Surface variant="glass" radius="xl" padding="xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
              Discovery workspace
            </p>
            <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.01em] text-foreground">
              Open your workspace
            </h1>
            <p className="mt-2 text-[14px] leading-6 text-foreground-secondary">
              Paste the API key you received during organization signup. Stored
              in this browser only.
            </p>
            <input
              value={inputKey}
              onChange={(event) => setInputKey(event.target.value)}
              className="mt-5 h-11 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
              placeholder="bd_live_..."
              autoFocus
            />
            <div className="mt-5 flex items-center justify-between gap-3">
              <Link
                href="/discover/signup"
                className="text-[13px] text-foreground-secondary underline underline-offset-4 decoration-glass-border-hover hover:text-foreground"
              >
                Need access?
              </Link>
              <Button
                type="button"
                disabled={!inputKey.trim()}
                rightIcon={<ArrowRight />}
                onClick={() => {
                  const k = inputKey.trim();
                  window.localStorage.setItem("buffalo_discover_api_key", k);
                  setApiKey(k);
                }}
              >
                Continue
              </Button>
            </div>
          </Surface>
        </div>
      </div>
    );
  }

  // ────────────────────────  Authenticated workspace  ──────────────────────── //
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-[1180px] px-5 py-10 md:px-8 md:py-12">
        {/* Header */}
        <div className="flex flex-col gap-5 border-b border-glass-border pb-8 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <Link
              href="/discover"
              className="text-[12px] font-medium text-foreground-secondary hover:text-foreground"
            >
              ← Back to discovery
            </Link>
            <h1 className="mt-3 truncate text-[30px] font-semibold tracking-[-0.01em] text-foreground md:text-[36px]">
              {org?.name ?? "Discovery workspace"}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-foreground-secondary">
              {org ? (
                <>
                  <Badge variant="secondary" appearance="light" size="sm">
                    {org.type}
                  </Badge>
                  <Badge variant="blue" appearance="light" size="sm">
                    {org.plan}
                  </Badge>
                  <span>
                    {org.queryCount}/{org.queryLimit} queries this month ·{" "}
                    {queryPercent}%
                  </span>
                </>
              ) : (
                <span>Loading access…</span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link href="/discover/workspace/settings">Settings</Link>
            </Button>
            <Button asChild rightIcon={<Search size={16} />}>
              <Link href="/discover/results">New search</Link>
            </Button>
          </div>
        </div>

        {/* Query budget bar */}
        {org && (
          <div className="mt-5">
            <div className="h-1 w-full overflow-hidden rounded-full bg-glass-fill-strong">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500"
                style={{ width: `${queryPercent}%` }}
                aria-hidden
              />
            </div>
          </div>
        )}

        {/* Three queues */}
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* Saved searches */}
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark
                  size={15}
                  strokeWidth={1.8}
                  className="text-foreground-secondary"
                />
                <h2 className="text-[15px] font-semibold text-foreground">
                  Saved searches
                </h2>
              </div>
              <Badge variant="secondary" appearance="light" size="sm">
                {searches.length}
              </Badge>
            </div>
            <div className="mt-4 flex-1 space-y-2">
              {loading && <SkeletonRow />}
              {!loading && searches.length === 0 && (
                <EmptyState
                  title="No saved searches"
                  description="Run a search from Discover and save it to pull it back later."
                />
              )}
              {searches.map((search) => (
                <Surface
                  key={search.id}
                  variant="ghost"
                  radius="md"
                  padding="md"
                  interactive
                  className="border border-glass-border bg-background"
                >
                  <p className="line-clamp-1 text-[13.5px] font-medium text-foreground">
                    {search.name ?? search.query}
                  </p>
                  <p className="mt-1 text-[12px] text-foreground-secondary">
                    {search.resultCount} match
                    {search.resultCount === 1 ? "" : "es"}
                  </p>
                </Surface>
              ))}
            </div>
          </Surface>

          {/* Saved builders */}
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserRoundCheck
                  size={15}
                  strokeWidth={1.8}
                  className="text-foreground-secondary"
                />
                <h2 className="text-[15px] font-semibold text-foreground">
                  Shortlist
                </h2>
              </div>
              <Badge variant="secondary" appearance="light" size="sm">
                {builders.length}
              </Badge>
            </div>
            <div className="mt-4 flex-1 space-y-2">
              {loading && <SkeletonRow />}
              {!loading && builders.length === 0 && (
                <EmptyState
                  title="No saved builders"
                  description="Save builders from search results to keep them in one place."
                />
              )}
              {builders.map((b) => (
                <Surface
                  key={b.id}
                  variant="ghost"
                  radius="md"
                  padding="md"
                  interactive
                  className="border border-glass-border bg-background"
                  as={b.builderHandle ? Link : "div"}
                  {...(b.builderHandle
                    ? { href: `/discover/b/${b.builderHandle}` }
                    : {})}
                >
                  <p className="line-clamp-1 text-[13.5px] font-medium text-foreground">
                    {b.builderName ?? b.builderHandle ?? b.builderId}
                  </p>
                  {b.builderOneLiner ? (
                    <p className="mt-1 line-clamp-2 text-[12px] text-foreground-secondary">
                      {b.builderOneLiner}
                    </p>
                  ) : b.notes ? (
                    <p className="mt-1 line-clamp-2 text-[12px] text-foreground-secondary">
                      {b.notes}
                    </p>
                  ) : null}
                </Surface>
              ))}
            </div>
          </Surface>

          {/* Contact requests */}
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail
                  size={15}
                  strokeWidth={1.8}
                  className="text-foreground-secondary"
                />
                <h2 className="text-[15px] font-semibold text-foreground">
                  Outbound
                </h2>
              </div>
              <Badge variant="secondary" appearance="light" size="sm">
                {contacts.length}
              </Badge>
            </div>
            <div className="mt-4 flex-1 space-y-2">
              {loading && <SkeletonRow />}
              {!loading && contacts.length === 0 && (
                <EmptyState
                  title="No outbound yet"
                  description="Contact requests you send to a builder show up here."
                />
              )}
              {contacts.map((request) => {
                const label =
                  request.builderName ??
                  (request.builderHandle
                    ? `@${request.builderHandle}`
                    : null) ??
                  `Builder ${request.builderId.slice(0, 6)}…`;
                return (
                  <Surface
                    key={request.id}
                    variant="ghost"
                    radius="md"
                    padding="md"
                    className="border border-glass-border bg-background"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-[13.5px] font-medium text-foreground">
                        {label}
                      </p>
                      <Badge
                        variant={statusVariant(request.status)}
                        appearance="light"
                        size="sm"
                      >
                        {request.status}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-foreground-secondary">
                      {request.message}
                    </p>
                  </Surface>
                );
              })}
            </div>
          </Surface>
        </div>

        {/* API access (collapsible-ish surface, smaller priority) */}
        <Surface variant="glass" radius="lg" padding="lg" className="mt-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <KeyRound
                size={16}
                strokeWidth={1.8}
                className="text-foreground-secondary"
              />
              <div>
                <h3 className="text-[14px] font-semibold text-foreground">
                  API &amp; MCP access
                </h3>
                <p className="mt-0.5 text-[12.5px] text-foreground-secondary">
                  Endpoint /api/mcp · key prefix{" "}
                  <code className="text-foreground">
                    {org?.apiKeyPrefix ?? apiKey.slice(0, 12)}
                  </code>
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              onClick={() => void regenerateKey()}
            >
              Regenerate
            </Button>
          </div>
          {newKey && showKey && (
            <Surface
              variant="ghost"
              radius="md"
              padding="md"
              className="mt-4 border border-glass-border bg-background"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                New key — copy now, you won&rsquo;t see it again
              </p>
              <code className="mt-2 block break-all text-[12.5px] text-foreground">
                {newKey}
              </code>
            </Surface>
          )}
        </Surface>
      </div>
    </div>
  );
}

function SkeletonRow() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-14 w-full animate-pulse rounded-panel border border-glass-border bg-glass-fill"
        />
      ))}
    </div>
  );
}
