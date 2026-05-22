"use client";

import { ArrowRight, Bookmark, CheckCircle2, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  EmptyState,
  FilterGroup,
  Input,
  Surface,
} from "@/components/ui-next";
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
    <FilterGroup
      options={ORG_TYPES}
      value={value}
      onValueChange={(next) => onChange(next as DiscoveryOrgType)}
    />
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
    <div className={cn("flex flex-col gap-4", compact && "gap-3")}>
      <Surface variant="panel" radius="xl" padding="sm">
        <div className="flex flex-col gap-2 md:flex-row">
          <div className="min-w-0 flex-1">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submit();
                }
              }}
              placeholder="Describe the builders you want to find"
              leftIcon={<Search size={18} strokeWidth={1.6} />}
              className="h-12 rounded-button border-transparent px-11"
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
      </Surface>
      <OrgTypeSelector value={orgType} onChange={setOrgType} />
    </div>
  );
}

function BuilderResultCard({ builder }: { builder: DiscoveryBuilderResult }) {
  const density = Math.max(
    0,
    Math.min(100, Math.round(builder.proofDensityScore)),
  );
  return (
    <Card variant="panel" radius="xl" padding="lg">
      <CardHeader className="mb-0 flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card text-[14px] font-semibold text-foreground">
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
              <CardTitle as="h2" className="truncate text-[18px]">
                {builder.name}
              </CardTitle>
              <CardDescription className="truncate text-[13px] leading-5">
                @{builder.handle}
                {builder.school ? ` · ${builder.school}` : ""}
                {builder.graduationYear ? ` · ${builder.graduationYear}` : ""}
              </CardDescription>
            </div>
          </div>
          {builder.oneLiner && (
            <CardDescription className="mt-4 max-w-2xl">
              {builder.oneLiner}
            </CardDescription>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 md:min-w-[140px]">
          <div className="text-right">
            <CardMeta>Density</CardMeta>
            <p className="mt-0.5 text-[22px] font-semibold leading-none tabular-nums text-foreground">
              {density}
              <span className="text-[12px] font-normal text-foreground-tertiary">
                {" "}
                /100
              </span>
            </p>
          </div>
          <div className="h-1 w-24 overflow-hidden rounded-full bg-card">
            <div
              className="h-full rounded-full bg-foreground"
              style={{ width: `${density}%` }}
              aria-hidden
            />
          </div>
          <div className="flex gap-2">
            <Badge variant="info" appearance="light" size="sm">
              {builder.projectCount} projects
            </Badge>
            <Badge variant="success" appearance="light" size="sm">
              {builder.vouchCount} vouches
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="mt-5">
        {builder.matchReasons.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {builder.matchReasons.map((reason) => (
              <Badge
                key={reason}
                variant="info"
                appearance="light"
                size="md"
                className="gap-1.5"
              >
                <CheckCircle2 size={12} strokeWidth={2} />
                {reason}
              </Badge>
            ))}
          </div>
        )}

        {builder.projects.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {builder.projects.slice(0, 2).map((project) => (
              <Surface
                key={project.id}
                variant="panel"
                radius="md"
                padding="md"
                className="border-border bg-background"
              >
                <CardTitle className="text-[13px]">{project.title}</CardTitle>
                <CardDescription className="mt-1 text-[12px] leading-5">
                  {[project.stage, ...project.evidenceTypes]
                    .filter(Boolean)
                    .join(" · ")}
                </CardDescription>
              </Surface>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {builder.skills.slice(0, 6).map((skill) => (
            <Badge key={skill} variant="secondary" appearance="light" size="sm">
              {skill}
            </Badge>
          ))}
        </div>
        <Link
          href={`/discover/b/${builder.handle}`}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
        >
          View proof
          <ArrowRight size={14} strokeWidth={2} />
        </Link>
      </CardFooter>
    </Card>
  );
}

export function DiscoverLandingScreen() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1180px] px-5 py-16 md:px-8 md:py-24">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
              Discover
            </p>
            <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-normal text-foreground md:text-[56px]">
              Search builders by what they shipped.
            </h1>
            <p className="mt-5 max-w-[640px] text-[16px] leading-[1.55] text-foreground-secondary md:text-[17px]">
              Search shipped work with a sentence. Ranked by projects, vouches,
              live demos, and outcomes — not resume keywords. Plain search, MCP,
              or API.
            </p>
          </div>
          <div className="mt-10 max-w-4xl">
            <DiscoverySearchForm />
          </div>
          <div className="mt-6">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
              Try one
            </p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_QUERIES.map((query) => (
                <Button
                  key={query}
                  asChild
                  variant="secondary"
                  size="sm"
                  className="h-auto whitespace-normal py-2 text-left"
                >
                  <Link
                    href={`/discover/results?q=${encodeURIComponent(query)}&orgType=recruiter`}
                  >
                    {query}
                  </Link>
                </Button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 py-12 md:px-8 md:py-16">
        <Surface
          variant="panel"
          radius="xl"
          padding="xl"
          className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-foreground-secondary">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2
                size={14}
                strokeWidth={1.8}
                className="text-foreground"
              />
              Consent-filtered results
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2
                size={14}
                strokeWidth={1.8}
                className="text-foreground"
              />
              Evidence-ranked, not keyword-ranked
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2
                size={14}
                strokeWidth={1.8}
                className="text-foreground"
              />
              MCP &amp; API access
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="secondary">
              <Link href="/discover/workspace">Open workspace</Link>
            </Button>
            <Button asChild rightIcon={<ArrowRight />}>
              <Link href="/discover/signup">Request org access</Link>
            </Button>
          </div>
        </Surface>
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
          <h1 className="mt-4 text-[32px] font-semibold tracking-normal text-foreground">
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
            <Surface
              variant="panel"
              radius="xl"
              padding="xl"
              className="text-[14px] text-foreground-secondary"
            >
              Searching shipped work…
            </Surface>
          )}

          {error && (
            <Surface
              variant="ghost"
              radius="xl"
              padding="xl"
              className="border border-destructive/20 bg-destructive/10 text-[14px] text-destructive"
            >
              {error}
            </Surface>
          )}

          {!loading && !error && data?.builders.length === 0 && (
            <EmptyState
              title="No matches yet — Buffalo Projects is brand new."
              description="The directory fills as students publish. In the meantime, see what a profile looks like, post a program to attract them, or save this search to get pinged when matches arrive."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/example">See an example profile</Link>
                  </Button>
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/discover/signup">Post a program</Link>
                  </Button>
                </div>
              }
            />
          )}

          {data && data.builders.length > 0 && (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] text-foreground-secondary">
                {data.total} consenting builder{data.total === 1 ? "" : "s"}{" "}
                matched · ranked by proof density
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
