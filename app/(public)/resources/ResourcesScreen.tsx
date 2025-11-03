"use client";

import {
  ExternalLink,
  Filter,
  Mail,
  MapPin,
  Search,
  Target,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { resourceService } from "@/services/resourceService";
import type {
  BuffaloResource,
  ResourceCategory,
  ResourceStage,
} from "@/types/resource";
import { logger } from "@/utils/logger";

const STAGE_LABELS: Record<ResourceStage, string> = {
  all: "All stages",
  idea: "Idea",
  validation: "Validation",
  mvp: "MVP",
  growth: "Growth",
  scale: "Scale",
};

export function ResourcesScreen() {
  const router = useRouter();
  const [filteredResources, setFilteredResources] = useState<BuffaloResource[]>(
    [],
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStage, setSelectedStage] = useState<ResourceStage>("all");
  const [selectedCategory, setSelectedCategory] = useState<
    ResourceCategory | "all"
  >("all");
  const [loading, setLoading] = useState(true);

  const categoryConfig = resourceService.getCategoryConfig();
  const categories = useMemo(
    () => Object.entries(categoryConfig),
    [categoryConfig],
  );

  const filterResources = useCallback(async () => {
    try {
      const filter: Parameters<typeof resourceService.searchResources>[0] = {
        stage: selectedStage,
        ...(searchQuery ? { searchQuery } : {}),
        ...(selectedCategory !== "all" ? { category: selectedCategory } : {}),
      };
      const results = await resourceService.searchResources(filter);
      setFilteredResources(results);
    } catch (error) {
      logger.error("Failed to filter resources", error);
    }
  }, [searchQuery, selectedStage, selectedCategory]);

  const loadResources = useCallback(async () => {
    try {
      setLoading(true);
      const allResources = await resourceService.getAllResources();
      setFilteredResources(allResources);
    } catch (error) {
      logger.error("Failed to load resources", error);
      setFilteredResources([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  useEffect(() => {
    void filterResources();
  }, [filterResources]);

  const ResourceCard = ({ resource }: { resource: BuffaloResource }) => {
    const config = categoryConfig[resource.category];
    const primaryStage: ResourceStage = resource.stages.includes("all")
      ? "all"
      : (resource.stages[0] ?? "all");

    return (
      <Card variant="interactive" className="h-full space-y-4">
        <CardHeader className="space-y-2 pb-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="text-lg text-foreground">
                {resource.name}
              </CardTitle>
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                {config.name}
              </p>
            </div>
            <Badge
              variant="secondary"
              className="rounded-full bg-white/10 text-xs text-muted-foreground"
            >
              {STAGE_LABELS[primaryStage]}
            </Badge>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {resource.description}
          </p>
        </CardHeader>

        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div className="space-y-2">
            {resource.website && (
              <a
                href={resource.website}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 text-foreground transition-colors hover:text-primary"
              >
                <ExternalLink className="h-4 w-4 text-primary" />
                <span className="underline decoration-white/20 underline-offset-4 group-hover:decoration-primary/60">
                  {
                    resource.website
                      .replace(/^https?:\/\/(www\.)?/, "")
                      .split("/")[0]
                  }
                </span>
              </a>
            )}
            {resource.email && (
              <a
                href={`mailto:${resource.email}`}
                className="flex items-center gap-3 text-muted-foreground transition-colors hover:text-foreground"
              >
                <Mail className="h-4 w-4 text-primary/70" />
                <span className="text-xs">{resource.email}</span>
              </a>
            )}
            {resource.address && (
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <MapPin className="h-4 w-4 text-primary/70" />
                <span>{resource.address}</span>
              </div>
            )}
          </div>

          {resource.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {resource.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {(resource.eligibility || resource.applicationProcess) && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
              {resource.eligibility && (
                <div>
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Eligibility
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground/90">
                    {resource.eligibility}
                  </p>
                </div>
              )}
              {resource.applicationProcess && (
                <div>
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    How to apply
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground/90">
                    {resource.applicationProcess}
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
          aria-hidden
        />
        <div className="pointer-events-none absolute left-1/2 top-[18%] h-64 w-64 -translate-x-1/2 rounded-full bg-primary/30 blur-[130px]" />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-28 pb-20 text-center sm:px-6 lg:px-8">
          <span className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Buffalo resource index
          </span>
          <h1 className="font-display text-4xl leading-snug sm:text-5xl">
            The fastest way to find Buffalo programs that match your stage.
          </h1>
          <p className="mx-auto max-w-3xl text-base text-muted-foreground sm:text-lg">
            Browse accelerators, grants, co-working spaces, and mentors curated
            for Western New York founders. Filter by stage and focus to assemble
            your support stack.
          </p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              onClick={() => {
                router.push("/signup");
              }}
              className="h-12 rounded-full px-6 text-sm font-semibold"
            >
              Start a workspace
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                router.push("/projects");
              }}
              className="h-12 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
            >
              View public projects
            </Button>
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <Card variant="light" className="space-y-6">
            <CardHeader className="space-y-3 pb-0">
              <CardTitle className="flex items-center gap-3 text-lg text-foreground">
                <Filter className="h-5 w-5 text-primary" />
                Filter resources
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="space-y-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Search by name, focus, or keyword"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className="h-12 rounded-full pl-12"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {categories.map(([categoryKey, meta]) => (
                    <button
                      key={categoryKey}
                      onClick={() => {
                        const category = categoryKey as ResourceCategory;
                        setSelectedCategory(
                          selectedCategory === category ? "all" : category,
                        );
                      }}
                      className={
                        selectedCategory === categoryKey
                          ? "flex items-start gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-left text-sm text-foreground shadow-soft transition"
                          : "flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm text-muted-foreground transition hover:border-white/20 hover:text-foreground"
                      }
                    >
                      <span className="mt-1 h-2.5 w-2.5 rounded-full bg-primary" />
                      <div>
                        <p className="font-medium text-foreground">
                          {meta.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {meta.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Target className="h-4 w-4 text-primary" />
                  Stage focus
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(STAGE_LABELS).map(([stage, label]) => (
                    <button
                      key={stage}
                      onClick={() => setSelectedStage(stage as ResourceStage)}
                      className={
                        selectedStage === stage
                          ? "rounded-full border border-primary/50 bg-primary/20 px-4 py-2 text-xs font-medium text-primary-foreground"
                          : "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-muted-foreground hover:border-white/20 hover:text-foreground"
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Stage filters highlight resources best suited to your current
                  phase. Most organizations welcome conversations even if you
                  are earlier or later - reach out and mention Buffalo Projects.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          {loading ? (
            <Card
              variant="light"
              className="flex items-center justify-center py-20 text-muted-foreground"
            >
              Loading resources…
            </Card>
          ) : filteredResources.length === 0 ? (
            <Card
              variant="light"
              className="flex flex-col items-center gap-4 py-20 text-center"
            >
              <p className="font-display text-2xl text-foreground">
                No matches yet
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Adjust your filters or search terms to discover more Buffalo
                organizations supporting founders.
              </p>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {filteredResources.map((resource) => (
                <ResourceCard key={resource.id} resource={resource} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl rounded-3xl border border-white/10 bg-white/[0.04] px-6 py-16 text-center backdrop-blur-xl sm:px-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Recommend a resource
          </span>
          <h2 className="mt-6 font-display text-3xl text-foreground sm:text-4xl">
            Helping Buffalo founders starts with sharing what you know.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">
            Have a program, mentor, or funder we should list? Email us and we
            will add it so the entire community can rise together.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button
              variant="ghost"
              className="h-11 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.location.href = "mailto:hello@buffaloprojects.com";
                }
              }}
            >
              Email hello@buffaloprojects.com
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
