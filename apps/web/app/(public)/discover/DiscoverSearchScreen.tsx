"use client";

import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { Badge, Button } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import type { DiscoveryOrgType } from "@/types/accelerator";

const ORG_TYPES: Array<{ value: DiscoveryOrgType; label: string }> = [
  { value: "recruiter", label: "Recruiter" },
  { value: "accelerator", label: "Accelerator" },
  { value: "investor", label: "Investor" },
  { value: "grant", label: "Grant" },
  { value: "mentor", label: "Mentor" },
];

const EXAMPLE_QUERIES = [
  "CS students graduating 2027 who shipped products with real users",
  "founders with revenue evidence and vouches",
  "React builders with GitHub proof and live demos",
];

interface DiscoveryBuilderResult {
  id: string;
  handle: string;
  name: string;
  oneLiner?: string | null;
  avatarUrl?: string | null;
  school?: string | null;
  graduationYear?: number | null;
  location?: string | null;
  skills: string[];
  projectCount: number;
  vouchCount: number;
  proofDensityScore: number;
  matchReasons: string[];
  evidenceTypes: string[];
  projects: Array<{
    id: string;
    slug?: string | null;
    title: string;
    stage?: string | null;
    skills: string[];
    evidenceTypes: string[];
  }>;
}

interface DiscoverySearchResponse {
  total: number;
  builders: DiscoveryBuilderResult[];
  parsedFilters: Record<string, unknown>;
}

function OrgTypeSelector({
  value,
  onChange,
}: {
  value: DiscoveryOrgType;
  onChange: (next: DiscoveryOrgType) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {ORG_TYPES.map((type) => {
        const active = value === type.value;
        return (
          <button
            key={type.value}
            type="button"
            onClick={() => onChange(type.value)}
            className={cn(
              "rounded-button border px-3 py-2 text-[13px] font-medium transition-colors",
              active
                ? "border-primary/35 bg-primary/15 text-primary"
                : "border-glass-border bg-glass-fill text-foreground-secondary hover:border-glass-border-hover hover:text-foreground",
            )}
          >
            {type.label}
          </button>
        );
      })}
    </div>
  );
}

function DiscoverySearchForm({
  initialQuery = "",
  initialOrgType = "recruiter",
  compact,
}: {
  initialQuery?: string;
  initialOrgType?: DiscoveryOrgType;
  compact?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [orgType, setOrgType] = useState<DiscoveryOrgType>(initialOrgType);

  const submit = () => {
    const params = new URLSearchParams();
    if (query.trim()) {
      params.set("q", query.trim());
    }
    params.set("orgType", orgType);
    router.push(`/discover/results?${params.toString()}`);
  };

  return (
    <div className={cn("space-y-4", compact && "space-y-3")}>
      <div className="rounded-[20px] border border-glass-border bg-glass-fill p-2 shadow-[0_24px_80px_-48px_rgba(59,130,246,0.85)] backdrop-blur-2xl">
        <div className="flex flex-col gap-2 md:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              size={18}
              strokeWidth={1.6}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-foreground-secondary"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submit();
                }
              }}
              placeholder="Describe the builders you want to find"
              className="h-13 w-full rounded-button border border-transparent bg-background px-11 text-[15px] text-foreground outline-none placeholder:text-foreground-secondary/60 focus:border-primary/40"
            />
          </div>
          <Button
            type="button"
            size="xl"
            onClick={submit}
            rightIcon={<ArrowRight size={18} />}
            className="md:w-auto"
          >
            Search
          </Button>
        </div>
      </div>
      <OrgTypeSelector value={orgType} onChange={setOrgType} />
    </div>
  );
}

function BuilderResultCard({ builder }: { builder: DiscoveryBuilderResult }) {
  return (
    <article className="rounded-[20px] border border-glass-border bg-glass-fill p-5 backdrop-blur-2xl">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-glass-border bg-surface-elevated text-[14px] font-semibold text-primary">
              {builder.avatarUrl ? (
                <img
                  src={builder.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                builder.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[18px] font-semibold text-foreground">
                {builder.name}
              </h2>
              <p className="truncate text-[13px] text-foreground-secondary">
                @{builder.handle}
                {builder.school ? ` · ${builder.school}` : ""}
                {builder.graduationYear ? ` · ${builder.graduationYear}` : ""}
              </p>
            </div>
          </div>
          {builder.oneLiner && (
            <p className="mt-4 max-w-2xl text-[14px] leading-6 text-foreground-secondary">
              {builder.oneLiner}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Badge variant="blue" appearance="light">
            {builder.projectCount} projects
          </Badge>
          <Badge variant="success" appearance="light">
            {builder.vouchCount} vouches
          </Badge>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {builder.matchReasons.map((reason) => (
          <span
            key={reason}
            className="inline-flex items-center gap-1.5 rounded-md border border-primary/15 bg-primary/10 px-2.5 py-1 text-[12px] font-medium text-primary"
          >
            <CheckCircle2 size={13} strokeWidth={1.8} />
            {reason}
          </span>
        ))}
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {builder.projects.slice(0, 2).map((project) => (
          <div
            key={project.id}
            className="rounded-panel border border-divider bg-background p-3"
          >
            <p className="text-[13px] font-semibold text-foreground">
              {project.title}
            </p>
            <p className="mt-1 text-[12px] text-foreground-secondary">
              {[project.stage, ...project.evidenceTypes]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {builder.skills.slice(0, 6).map((skill) => (
            <Badge key={skill} variant="secondary" appearance="light">
              {skill}
            </Badge>
          ))}
        </div>
        <Link
          href={`/discover/b/${builder.handle}`}
          className="text-[13px] font-medium text-primary hover:text-primary/80"
        >
          View discovery profile
        </Link>
      </div>
    </article>
  );
}

export function DiscoverLandingScreen() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <section className="border-b border-glass-border bg-[linear-gradient(180deg,rgba(59,130,246,0.14),rgba(10,13,20,0))]">
        <div className="mx-auto max-w-[1120px] px-6 py-20 md:py-24">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-md border border-primary/20 bg-primary/10 px-3 py-1.5 text-[13px] font-medium text-primary">
              <Sparkles size={14} strokeWidth={1.7} />
              AI-readable proof search
            </div>
            <h1 className="text-balance text-[42px] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground md:text-[64px]">
              Find builders by what they have actually shipped.
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-7 text-foreground-secondary">
              Search Buffalo Projects by proof density, evidence signals,
              project stage, and builder consent instead of resume keywords.
            </p>
          </div>
          <div className="mt-10 max-w-4xl">
            <DiscoverySearchForm />
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {EXAMPLE_QUERIES.map((query) => (
              <Link
                key={query}
                href={`/discover/results?q=${encodeURIComponent(query)}&orgType=accelerator`}
                className="rounded-md border border-glass-border bg-glass-fill px-3 py-2 text-[13px] text-foreground-secondary transition-colors hover:border-primary/25 hover:text-foreground"
              >
                {query}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1120px] gap-4 px-6 py-12 md:grid-cols-3">
        {[
          {
            title: "Consent first",
            body: "Builders decide which organization types can find them.",
          },
          {
            title: "Evidence ranked",
            body: "Results favor public projects, live demos, GitHub, metrics, and vouches.",
          },
          {
            title: "Agent ready",
            body: "The same search layer can power workspaces, APIs, and MCP tools.",
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-[20px] border border-glass-border bg-glass-fill p-5"
          >
            <ShieldCheck size={18} strokeWidth={1.6} className="text-primary" />
            <h2 className="mt-4 text-[15px] font-semibold text-foreground">
              {item.title}
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-foreground-secondary">
              {item.body}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}

function ResultsInner() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const initialOrgType = useMemo(() => {
    const raw = searchParams.get("orgType");
    return ORG_TYPES.some((type) => type.value === raw)
      ? (raw as DiscoveryOrgType)
      : "recruiter";
  }, [searchParams]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DiscoverySearchResponse | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [savingSearch, setSavingSearch] = useState(false);

  useEffect(() => {
    setApiKey(window.localStorage.getItem("buffalo_discover_api_key") ?? "");
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetch("/api/discover/search", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify({
            query,
            orgType: initialOrgType,
            limit: 20,
          }),
        });
        if (!res.ok) {
          throw new Error("Search failed");
        }
        const nextData = (await res.json()) as DiscoverySearchResponse;
        if (!cancelled) {
          setData(nextData);
        }
      } catch {
        if (!cancelled) {
          setError("Could not search builders right now.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [apiKey, query, initialOrgType]);

  const saveSearch = async () => {
    if (!apiKey) {
      setSaveMessage("Create discovery access to save searches.");
      return;
    }
    if (!query.trim() || !data) {
      setSaveMessage("Run a search before saving it.");
      return;
    }

    setSavingSearch(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/discover/org/searches", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          parsedFilters: data.parsedFilters,
          resultCount: data.total,
        }),
      });
      if (!res.ok) {
        throw new Error("Save failed");
      }
      setSaveMessage("Saved to your discovery workspace.");
    } catch {
      setSaveMessage("Could not save this search right now.");
    } finally {
      setSavingSearch(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-[1120px] px-6 py-10">
        <div className="mb-8">
          <Link
            href="/discover"
            className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
          >
            Back to discovery
          </Link>
          <h1 className="mt-4 text-[32px] font-semibold tracking-[-0.01em] text-foreground">
            Builder results
          </h1>
          <div className="mt-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-[15px] text-foreground-secondary">
              Ranked by proof density and filtered by builder consent.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {saveMessage && (
                <p className="text-[12px] text-foreground-secondary">
                  {saveMessage}
                </p>
              )}
              <Button
                type="button"
                variant="secondary"
                leftIcon={<Bookmark size={16} />}
                disabled={savingSearch}
                onClick={() => {
                  void saveSearch();
                }}
              >
                {savingSearch ? "Saving..." : "Save search"}
              </Button>
            </div>
          </div>
        </div>

        <DiscoverySearchForm
          initialQuery={query}
          initialOrgType={initialOrgType}
          compact
        />

        <div className="mt-8">
          {loading && (
            <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8 text-[14px] text-foreground-secondary">
              Searching proof pages...
            </div>
          )}

          {error && (
            <div className="rounded-[20px] border border-destructive/20 bg-destructive/10 p-8 text-[14px] text-destructive">
              {error}
            </div>
          )}

          {!loading && !error && data?.builders.length === 0 && (
            <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8">
              <h2 className="text-[17px] font-semibold text-foreground">
                No consenting builders matched that search yet.
              </h2>
              <p className="mt-2 text-[14px] text-foreground-secondary">
                Try broadening the query, using a different organization type,
                or searching for evidence like GitHub, users, revenue, or
                vouches.
              </p>
            </div>
          )}

          {data && data.builders.length > 0 && (
            <div className="space-y-4">
              <p className="text-[13px] text-foreground-secondary">
                {data.total} consenting builder{data.total === 1 ? "" : "s"}{" "}
                matched
              </p>
              {data.builders.map((builder) => (
                <BuilderResultCard key={builder.id} builder={builder} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DiscoverResultsScreen() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-3.5rem)] bg-background px-6 py-10 text-foreground-secondary">
          Loading discovery...
        </div>
      }
    >
      <ResultsInner />
    </Suspense>
  );
}
