"use client";

import { format } from "date-fns";
import type { DocumentSnapshot } from "firebase/firestore";
import {
  ExternalLink,
  Heart,
  Loader2,
  Rocket,
  Search,
  Tag as TagIcon,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { FadeIn, StaggerContainer, StaggerItem } from "@/components/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Skeleton";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { localWorkspaceService } from "@/services/localWorkspaceService";
import type { Workspace } from "@/types";

const RESULTS_PER_PAGE = 20;

type StageKey = Exclude<Workspace["stage"], undefined>;
type StageFilterValue = "all" | StageKey;
type SortOptionValue = "published" | "updated" | "pivots" | "alpha";

interface StageFilterOption {
  value: StageFilterValue;
  label: string;
}

interface SortOption {
  value: SortOptionValue;
  label: string;
  orderBy: "publishedAt" | "lastModified" | "projectName";
  direction: "asc" | "desc";
  localSort?: (a: Workspace, b: Workspace) => number;
}

const STAGE_FILTERS: StageFilterOption[] = [
  { value: "all", label: "All" },
  { value: "idea", label: "Idea" },
  { value: "building", label: "Building" },
  { value: "testing", label: "Testing" },
  { value: "launching", label: "Launched" },
];

const SORT_OPTIONS: SortOption[] = [
  {
    value: "published",
    label: "Recently Published",
    orderBy: "publishedAt",
    direction: "desc",
  },
  {
    value: "updated",
    label: "Recently Updated",
    orderBy: "lastModified",
    direction: "desc",
  },
  {
    value: "pivots",
    label: "Most Pivots",
    orderBy: "lastModified",
    direction: "desc",
    localSort: (a, b) =>
      (b.pivots?.length ?? 0) - (a.pivots?.length ?? 0),
  },
  {
    value: "alpha",
    label: "Alphabetical",
    orderBy: "projectName",
    direction: "asc",
    localSort: (a, b) =>
      a.projectName.localeCompare(b.projectName, "en", {
        sensitivity: "base",
      }),
  },
];

const SORT_OPTION_MAP = SORT_OPTIONS.reduce(
  (acc, option) => {
    acc[option.value] = option;
    return acc;
  },
  {} as Record<SortOptionValue, SortOption>,
);

const STAGE_VALUES = STAGE_FILTERS.map((option) => option.value);

const DEFAULT_SORT: SortOptionValue = "updated";

const parseTimestamp = (value?: string): number => {
  if (!value) {
    return 0;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const mergeProjectLists = (
  existing: Workspace[],
  incoming: Workspace[],
): Workspace[] => {
  const map = new Map(existing.map((workspace) => [workspace.code, workspace]));
  for (const workspace of incoming) {
    map.set(workspace.code, workspace);
  }
  return Array.from(map.values());
};

const toSearchTokens = (value: string | undefined): string =>
  (value ?? "").toLowerCase();

export function PublicProjectsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [projects, setProjects] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [stageFilter, setStageFilter] = useState<StageFilterValue>("all");
  const [sortOption, setSortOption] =
    useState<SortOptionValue>(DEFAULT_SORT);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [buffaloOnly, setBuffaloOnly] = useState(false);

  const [stageCounts, setStageCounts] = useState<
    Partial<Record<StageKey, number>>
  >({});

  useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => {
      clearTimeout(handle);
    };
  }, [searchQuery]);

  useEffect(() => {
    const stageParam = searchParams.get("stage");
    if (
      stageParam &&
      STAGE_VALUES.includes(stageParam as StageFilterValue)
    ) {
      setStageFilter(stageParam as StageFilterValue);
    } else if (!stageParam) {
      setStageFilter("all");
    }

    const sortParam = searchParams.get("sort");
    if (
      sortParam &&
      Object.prototype.hasOwnProperty.call(SORT_OPTION_MAP, sortParam)
    ) {
      setSortOption(sortParam as SortOptionValue);
    } else if (!sortParam) {
      setSortOption(DEFAULT_SORT);
    }

    const tagsParam = searchParams.get("tags");
    if (tagsParam) {
      setSelectedTags(
        tagsParam
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      );
    } else {
      setSelectedTags([]);
    }

    const queryParam = searchParams.get("q");
    if (queryParam !== null) {
      setSearchQuery(queryParam);
    } else {
      setSearchQuery("");
    }

    const buffaloParam = searchParams.get("buffalo");
    if (buffaloParam === "1" || buffaloParam === "true") {
      setBuffaloOnly(true);
    } else if (buffaloParam === "0" || buffaloParam === "false" || buffaloParam === null) {
      setBuffaloOnly(false);
    }
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (stageFilter !== "all") {
      params.set("stage", stageFilter);
    }
    if (sortOption !== DEFAULT_SORT) {
      params.set("sort", sortOption);
    }
    if (selectedTags.length > 0) {
      params.set("tags", selectedTags.join(","));
    }
    if (searchQuery.trim().length > 0) {
      params.set("q", searchQuery.trim());
    }
    if (buffaloOnly) {
      params.set("buffalo", "1");
    }

    const queryString = params.toString();
    router.replace(
      queryString ? `${pathname}?${queryString}` : pathname,
      { scroll: false },
    );
  }, [buffaloOnly, pathname, router, stageFilter, sortOption, selectedTags, searchQuery]);

  useEffect(() => {
    const stageKeys = STAGE_FILTERS.filter(
      (option): option is StageFilterOption & { value: StageKey } =>
        option.value !== "all",
    ).map((option) => option.value);

    void firebaseDatabase
      .getPublicWorkspaceStageCounts(stageKeys)
      .then((counts) => {
        setStageCounts(counts);
      })
      .catch(() => {
        setStageCounts({});
      });
  }, []);

  const loadFromLocalFallback = useCallback(() => {
    const localProjects = localWorkspaceService
      .getWorkspaces()
      .filter((workspace) => workspace.isPublic);
    setProjects(localProjects);
    setHasMore(false);
    setCursor(null);
  }, []);

  const activeSort = SORT_OPTION_MAP[sortOption];

  const fetchProjects = useCallback(
    async ({ reset = false }: { reset?: boolean } = {}) => {
      const startAfterCursor = reset ? null : cursor;
      try {
        setFetchError(null);
        if (reset) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }

        const response = await firebaseDatabase.getPublicWorkspacesPage({
          limit: RESULTS_PER_PAGE,
          orderBy: activeSort.orderBy,
          orderDirection: activeSort.direction,
          ...(stageFilter === "all" ? {} : { stage: stageFilter }),
          ...(startAfterCursor ? { startAfter: startAfterCursor } : {}),
          ...(selectedTags.length > 0 ? { tags: selectedTags } : {}),
        });

        setProjects((prev) =>
          mergeProjectLists(reset ? [] : prev, response.workspaces),
        );
        setCursor(response.cursor ?? null);
        setHasMore(response.hasMore);
      } catch (error) {
        console.error("Failed to fetch public projects", error);
        if (reset) {
          setFetchError(
            "We couldn’t reach the public directory. Showing local data instead.",
          );
          loadFromLocalFallback();
        } else {
          setFetchError(
            "We couldn’t load more projects right now. Try again in a moment.",
          );
        }
      } finally {
        if (reset) {
          setLoading(false);
        } else {
          setLoadingMore(false);
        }
      }
    },
    [
      activeSort.direction,
      activeSort.orderBy,
      cursor,
      loadFromLocalFallback,
      selectedTags,
      stageFilter,
    ],
  );

  useEffect(() => {
    setProjects([]);
    setCursor(null);
    void fetchProjects({ reset: true });
  }, [fetchProjects, stageFilter, sortOption, selectedTags]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    projects.forEach((project) => {
      (project.tags ?? []).forEach((tag) => {
        if (tag && tag.trim().length > 0) {
          tagSet.add(tag);
        }
      });
    });
    return Array.from(tagSet).sort((a, b) =>
      a.localeCompare(b, "en", { sensitivity: "base" }),
    );
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = debouncedSearch.toLowerCase();
    const tagFilters = selectedTags.map((tag) => tag.toLowerCase());
    const activeStage = stageFilter === "all" ? null : stageFilter;

    const matches = projects.filter((project) => {
      const isBuffaloProject =
        Boolean(project.buffaloAffiliated) || project.location === "buffalo";
      if (buffaloOnly && !isBuffaloProject) {
        return false;
      }

      if (activeStage && project.stage !== activeStage) {
        return false;
      }

      if (tagFilters.length > 0) {
        const projectTags = (project.tags ?? []).map((tag) =>
          tag.toLowerCase(),
        );
        const matchesAny = projectTags.some((tag) =>
          tagFilters.includes(tag),
        );
        if (!matchesAny) {
          return false;
        }
      }

      if (normalizedQuery.length === 0) {
        return true;
      }

      const haystack = [
        toSearchTokens(project.projectName),
        toSearchTokens(project.description),
        toSearchTokens(project.projectDescription),
        ...(project.tags ?? []).map((tag) => tag.toLowerCase()),
      ].join(" ");

      return haystack.includes(normalizedQuery);
    });

    const sorted = [...matches];
    if (activeSort.localSort) {
      sorted.sort(activeSort.localSort);
    } else if (activeSort.orderBy === "projectName") {
      sorted.sort((a, b) =>
        a.projectName.localeCompare(b.projectName, "en", {
          sensitivity: "base",
        }),
      );
    } else if (activeSort.orderBy === "publishedAt") {
      sorted.sort(
        (a, b) =>
          parseTimestamp(b.publishedAt ?? b.createdAt) -
          parseTimestamp(a.publishedAt ?? a.createdAt),
      );
    } else {
      sorted.sort(
        (a, b) =>
          parseTimestamp(b.lastModified ?? b.createdAt) -
          parseTimestamp(a.lastModified ?? a.createdAt),
      );
    }

    return sorted;
  }, [activeSort, buffaloOnly, debouncedSearch, projects, selectedTags, stageFilter]);

  const pivotCount = useMemo(
    () =>
      projects.reduce(
        (acc, project) => acc + (project.pivots?.length ?? 0),
        0,
      ),
    [projects],
  );

  const totalStageCount = useMemo(
    () =>
      Object.values(stageCounts).reduce(
        (acc, value) => acc + (value ?? 0),
        0,
      ),
    [stageCounts],
  );

  const stageCountFor = (value: StageFilterValue): number => {
    if (value === "all") {
      return totalStageCount || projects.length;
    }
    const stageValue: StageKey = value;
    const count = stageCounts[stageValue];
    return typeof count === "number" ? count : 0;
  };

  const handleStageClick = (value: StageFilterValue) => {
    setStageFilter(value);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.filter((existing) => existing !== tag)
        : [...prev, tag],
    );
  };

  const resetFilters = () => {
    setStageFilter("all");
    setSortOption(DEFAULT_SORT);
    setSelectedTags([]);
    setSearchQuery("");
    setBuffaloOnly(false);
  };

  return (
    <div className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
          aria-hidden
        />
        <div className="pointer-events-none absolute left-1/2 top-[18%] h-72 w-72 -translate-x-1/2 rounded-full bg-primary/35 blur-[150px]" />

        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 pt-28 pb-20 text-center sm:px-6 lg:px-8">
          <FadeIn delay={0.1}>
            <span className="text-5xl">🦬</span>
          </FadeIn>
          <FadeIn delay={0.2}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
              Buffalo community showcase
            </span>
          </FadeIn>
          <FadeIn delay={0.3}>
            <h1 className="font-display text-4xl leading-tight sm:text-5xl">
              Track Buffalo&apos;s builders in public.
            </h1>
          </FadeIn>
          <FadeIn delay={0.4}>
            <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">
              Discover student ventures, community startups, and teams documenting
              every pivot. Buffalo Projects lets you follow their journey, learn
              what&apos;s working, and ship alongside them.
            </p>
          </FadeIn>
          <FadeIn delay={0.5}>
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <Button
                size="lg"
                onClick={() => {
                  router.push("/signup");
                }}
                className="h-12 rounded-full px-6 text-sm font-semibold"
              >
                <Rocket className="mr-2 h-4 w-4" />
                Share your project
              </Button>
              <Button
                size="lg"
                variant="ghost"
                onClick={() => {
                  router.push("/about");
                }}
                className="h-12 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
              >
                Learn about the community
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <StaggerContainer className="grid gap-4 sm:grid-cols-3">
            <StaggerItem>
              <Card
                variant="light"
                className="rounded-3xl border-white/10 bg-white/5 text-center"
              >
                <CardContent className="space-y-2 py-6">
                  <Users className="mx-auto h-6 w-6 text-primary" />
                  <p className="font-display text-2xl text-foreground">
                    {totalStageCount || projects.length}
                  </p>
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Projects shared
                  </p>
                </CardContent>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card
                variant="light"
                className="rounded-3xl border-white/10 bg-white/5 text-center"
              >
                <CardContent className="space-y-2 py-6">
                  <TrendingUp className="mx-auto h-6 w-6 text-primary" />
                  <p className="font-display text-2xl text-foreground">
                    {pivotCount}
                  </p>
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Pivots logged
                  </p>
                </CardContent>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card
                variant="light"
                className="rounded-3xl border-white/10 bg-white/5 text-center"
              >
                <CardContent className="space-y-2 py-6">
                  <Heart className="mx-auto h-6 w-6 text-primary" />
                  <p className="font-display text-2xl text-foreground">100%</p>
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Buffalo grit
                  </p>
                </CardContent>
              </Card>
            </StaggerItem>
          </StaggerContainer>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8 space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full max-w-xl">
                <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search Buffalo projects…"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  aria-label="Search projects"
                  className="h-12 rounded-full pl-12 text-sm"
                />
                {debouncedSearch.length > 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {filteredProjects.length} result
                    {filteredProjects.length === 1 ? "" : "s"} for “
                    {debouncedSearch}”
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Showing {filteredProjects.length} project
                    {filteredProjects.length === 1 ? "" : "s"} in the gallery
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Select
                  value={sortOption}
                  onValueChange={(value: SortOptionValue) =>
                    setSortOption(value)
                  }
                >
                  <SelectTrigger className="w-[220px] rounded-full border-white/10 bg-white/5">
                    <SelectValue placeholder="Sort projects" />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {SORT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={resetFilters}
                >
                  Clear filters
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {STAGE_FILTERS.map((stage) => {
                const isActive = stageFilter === stage.value;
                const count = stageCountFor(stage.value);
                return (
                  <Button
                    key={stage.value}
                    size="sm"
                    variant={isActive ? "default" : "ghost"}
                    className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                    onClick={() => handleStageClick(stage.value)}
                  >
                    {stage.label}
                    <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                      {count}
                    </span>
                  </Button>
                );
              })}
              <Button
                size="sm"
                variant={buffaloOnly ? "default" : "ghost"}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                onClick={() => setBuffaloOnly((prev) => !prev)}
              >
                🦬 Buffalo only
              </Button>
            </div>

            {availableTags.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {availableTags.map((tag) => {
                    const isActive = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition ${
                          isActive
                            ? "border-primary/60 bg-primary/20 text-foreground"
                            : "border-white/10 bg-white/5 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        }`}
                        onClick={() => toggleTag(tag)}
                      >
                        <TagIcon className="h-3 w-3" />
                        {tag}
                      </button>
                    );
                  })}
                </div>

                {selectedTags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedTags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="flex items-center gap-2 rounded-full bg-white/10 text-xs text-muted-foreground"
                      >
                        #{tag}
                        <button
                          type="button"
                          className="rounded-full bg-white/5 p-1 text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
                          onClick={() => toggleTag(tag)}
                          aria-label={`Remove tag ${tag}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {fetchError ? (
            <Card
              variant="light"
              className="mb-6 border border-red-500/40 bg-red-500/5 p-6 text-sm text-red-100"
            >
              {fetchError}
            </Card>
          ) : null}

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Card
                  key={`skeleton-${index}`}
                  variant="light"
                  className="rounded-3xl border-white/10 bg-white/5 p-6"
                >
                  <div className="space-y-4">
                    <Skeleton className="h-4 w-24 rounded-full" />
                    <Skeleton className="h-6 w-3/4 rounded" />
                    <Skeleton className="h-20 rounded" />
                    <div className="flex gap-3">
                      <Skeleton className="h-8 w-24 rounded-full" />
                      <Skeleton className="h-8 w-24 rounded-full" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <Card
              variant="light"
              className="flex flex-col items-center gap-4 py-16 text-center"
            >
              <Rocket className="h-10 w-10 text-primary" />
              <p className="font-display text-2xl text-foreground">
                No projects match your filters… yet.
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Adjust your search, remove a few tags, or clear filters to see more
                of Buffalo’s builders. Ready to contribute? Share your own project.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  size="sm"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={() => router.push("/signup")}
                >
                  Share a project
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={resetFilters}
                >
                  Clear filters
                </Button>
              </div>
            </Card>
          ) : (
            <>
              <StaggerContainer
                className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                staggerDelay={0.08}
              >
                {filteredProjects.map((project) => (
                  <StaggerItem key={project.code}>
                    <Card
                      variant="light"
                      className="group flex h-full flex-col justify-between rounded-3xl border-white/10 bg-white/5 p-6 transition hover:border-primary/60 hover:bg-white/10"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {project.stage ? (
                            <Badge
                              variant="secondary"
                              className="rounded-full bg-white/10 text-xs text-muted-foreground"
                            >
                              Stage: {project.stage}
                            </Badge>
                          ) : null}
                          {(project.buffaloAffiliated || project.location === "buffalo") && (
                            <Badge className="rounded-full bg-white/10 text-xs uppercase tracking-[0.24em]">
                              🦬 Buffalo
                            </Badge>
                          )}
                          <span>
                            Updated{" "}
                            {format(
                              new Date(
                                project.lastModified ?? project.createdAt,
                              ),
                              "MMM d, yyyy",
                            )}
                          </span>
                        </div>
                        <CardTitle className="font-display text-xl text-foreground">
                          {project.projectName}
                        </CardTitle>
                        <CardDescription className="line-clamp-3 text-sm text-muted-foreground">
                          {project.description ||
                            project.projectDescription ||
                            "Buffalo-based builder documenting their journey in public."}
                        </CardDescription>
                      </div>
                      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                        <Button
                          size="sm"
                          className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                          onClick={() => {
                            router.push(
                              project.slug ? `/p/${project.slug}` : `/p/${project.code}`,
                            );
                          }}
                        >
                          View project
                        </Button>
                        {project.publicLink ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              window.open(project.publicLink ?? "", "_blank");
                            }}
                          >
                            <ExternalLink className="mr-2 h-4 w-4" />
                            External link
                          </Button>
                        ) : null}
                      </div>
                    </Card>
                  </StaggerItem>
                ))}
              </StaggerContainer>

              {hasMore ? (
                <div className="mt-10 flex justify-center">
                  <Button
                    size="sm"
                    className="rounded-full px-6 text-xs uppercase tracking-[0.24em]"
                    onClick={() => {
                      void fetchProjects({ reset: false });
                    }}
                    disabled={loadingMore}
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading…
                      </>
                    ) : (
                      "Load more"
                    )}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
