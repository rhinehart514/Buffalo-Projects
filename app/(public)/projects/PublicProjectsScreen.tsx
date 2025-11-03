"use client";

import { format } from "date-fns";
import type { DocumentSnapshot } from "firebase/firestore";
import type { LucideIcon } from "lucide-react";
import {
  ExternalLink,
  FlaskConical,
  Hammer,
  Heart,
  Lightbulb,
  Loader2,
  Rocket,
  Search,
  Sparkles,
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { localWorkspaceService } from "@/services/localWorkspaceService";
import { bodyStyles, headingStyles } from "@/styles/typography";
import type { Workspace } from "@/types";

const RESULTS_PER_PAGE = 20;

type StageKey = Exclude<Workspace["stage"], undefined>;
type StageFilterValue = "all" | StageKey;
type SortOptionValue = "published" | "updated" | "pivots" | "alpha";

interface StageFilterOption {
  value: StageFilterValue;
  label: string;
  icon?: LucideIcon;
}

interface SortOption {
  value: SortOptionValue;
  label: string;
  orderBy: "publishedAt" | "lastModified" | "projectName";
  direction: "asc" | "desc";
  localSort?: (a: Workspace, b: Workspace) => number;
}

const STAGE_FILTERS: StageFilterOption[] = [
  { value: "all", label: "All", icon: Sparkles },
  { value: "idea", label: "Idea", icon: Lightbulb },
  { value: "building", label: "Building", icon: Hammer },
  { value: "testing", label: "Testing", icon: FlaskConical },
  { value: "launching", label: "Launched", icon: Rocket },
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
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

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

  const totalProjects = useMemo(
    () => (totalStageCount > 0 ? totalStageCount : projects.length),
    [projects.length, totalStageCount],
  );

  const totalMentorReactions = useMemo(
    () =>
      projects.reduce((acc, project) => acc + (project.likes ?? 0), 0),
    [projects],
  );

  const stageCountFor = (value: StageFilterValue): number => {
    if (value === "all") {
      return totalProjects;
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

  const statCards = [
    {
      label: "Projects shared",
      helper: "Teams building in public",
      value: totalProjects,
      icon: Users,
      emptyActionLabel: "Share yours",
      onEmptyAction: () => {
        router.push("/signup");
      },
    },
    {
      label: "Pivots logged",
      helper: "Documented course corrections",
      value: pivotCount,
      icon: TrendingUp,
      emptyActionLabel: "Log a pivot",
      onEmptyAction: () => {
        router.push("/studio");
      },
    },
    {
      label: "Mentor reactions",
      helper: "Signals of community support",
      value: totalMentorReactions,
      icon: Heart,
      emptyActionLabel: "Request feedback",
      onEmptyAction: () => {
        router.push("/mentor");
      },
    },
  ] as const;

  const filtersContent = (
    <>
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
          Stage
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {STAGE_FILTERS.map((stage) => {
            const isActive = stageFilter === stage.value;
            const count = stageCountFor(stage.value);
            const StageIcon = stage.icon;
            return (
              <Button
                key={stage.value}
                type="button"
                size="md"
                variant={isActive ? "primary" : "secondary"}
                className={cn(
                  "rounded-full px-5 text-sm transition-all",
                  isActive
                    ? "shadow-[0_24px_45px_-28px_rgba(59,130,246,0.55)]"
                    : "bg-white/8 text-muted-foreground hover:text-foreground"
                )}
                onClick={() => handleStageClick(stage.value)}
                aria-pressed={isActive}
              >
                {StageIcon ? (
                  <StageIcon className="mr-2 h-4 w-4" aria-hidden />
                ) : null}
                {stage.label}
                {count > 0 ? (
                  <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
                    {count}
                  </span>
                ) : null}
              </Button>
            );
          })}
          <Button
            type="button"
            size="md"
            variant={buffaloOnly ? "primary" : "secondary"}
            className={cn(
              "rounded-full px-5 text-sm transition-all",
              buffaloOnly
                ? "shadow-[0_24px_45px_-28px_rgba(59,130,246,0.55)]"
                : "bg-white/8 text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setBuffaloOnly((prev) => !prev)}
            aria-pressed={buffaloOnly}
          >
            🦬 Buffalo only
          </Button>
        </div>
      </div>

      {availableTags.length > 0 ? (
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Tags
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {availableTags.map((tag) => {
              const isActive = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-all",
                    isActive
                      ? "border-primary/60 bg-primary/20 text-foreground shadow-[0_18px_40px_-28px_rgba(59,130,246,0.55)]"
                      : "border-white/10 bg-white/5 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a]"
                  )}
                  onClick={() => toggleTag(tag)}
                  aria-pressed={isActive}
                >
                  <TagIcon className="h-3 w-3" aria-hidden />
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
                    className="rounded-full bg-white/5 p-1 text-muted-foreground transition hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a]"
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
    </>
  );

  const renderSortSelect = (className: string) => (
    <Select
      value={sortOption}
      onValueChange={(value: SortOptionValue) =>
        setSortOption(value)
      }
    >
      <SelectTrigger
        aria-label="Sort projects"
        className={className}
      >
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
  );

  return (
    <div className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-white/10 bg-[#05060a]">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.18),_rgba(15,23,42,0.25)_55%,_transparent_80%)]" />
          <div className="absolute -left-32 top-24 h-[420px] w-[420px] rounded-full bg-gradient-to-br from-primary/25 via-transparent to-transparent blur-[160px]" />
          <div className="absolute -right-24 bottom-16 h-[360px] w-[360px] rounded-full bg-gradient-to-br from-purple-500/30 via-transparent to-transparent blur-[150px]" />
        </div>

        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 py-28 text-center sm:px-6 lg:px-8">
          <FadeIn delay={0.15}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-5 py-1 text-[11px] uppercase tracking-[0.32em] text-muted-foreground backdrop-blur">
              <span className="text-base">🦬</span>
              Buffalo community showcase
            </span>
          </FadeIn>
          <FadeIn delay={0.25}>
            <h1
              className={cn(
                headingStyles({
                  level: "hero",
                  weight: "bold",
                  align: "center",
                }),
                "mx-auto max-w-4xl text-balance bg-gradient-to-br from-white via-white/90 to-white/70 text-transparent"
              )}
            >
              Track Buffalo&apos;s builders in public.
            </h1>
          </FadeIn>
          <FadeIn delay={0.35}>
            <p
              className={cn(
                bodyStyles({ variant: "lead", align: "center" }),
                "mx-auto max-w-3xl text-muted-foreground/90"
              )}
            >
              Discover student ventures, community startups, and tenacious teams
              documenting every pivot. Follow what&apos;s working, learn from their
              experiments, and ship alongside Buffalo&apos;s builders.
            </p>
          </FadeIn>
          <FadeIn delay={0.45}>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button
                variant="primary"
                size="lg"
                className="gap-2"
                onClick={() => {
                  router.push("/signup");
                }}
              >
                <Rocket className="h-4 w-4" />
                Share your project
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="gap-2 text-sm text-muted-foreground hover:text-foreground"
                onClick={() => {
                  router.push("/about");
                }}
              >
                Learn about the community
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="border-b border-white/10 bg-[#070910]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <StaggerContainer className="grid gap-5 sm:grid-cols-3">
            {statCards.map((stat) => {
              const StatIcon = stat.icon;
              const isZero = !stat.value;
              return (
                <StaggerItem key={stat.label}>
                  <Card
                    variant="light"
                    className="group relative overflow-hidden rounded-3xl border-white/10 bg-white/[0.04] p-0 shadow-[0_24px_60px_-32px_rgba(15,20,35,0.85)] transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:bg-white/[0.07] hover:shadow-[0_34px_75px_-28px_rgba(59,130,246,0.55)]"
                  >
                    <div
                      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      aria-hidden
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-purple-500/15" />
                    </div>
                    <CardContent className="relative space-y-4 rounded-3xl p-8 text-left">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-primary shadow-[0_12px_32px_-20px_rgba(59,130,246,0.75)]">
                        <StatIcon className="h-5 w-5" aria-hidden />
                      </div>
                      {isZero ? (
                        <p className="font-display text-2xl text-foreground">
                          Be the first!
                        </p>
                      ) : (
                        <p className="font-display text-4xl text-foreground">
                          {stat.value.toLocaleString()}
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground">
                        {stat.helper}
                      </p>
                      {isZero ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-fit rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                          onClick={stat.onEmptyAction}
                        >
                          {stat.emptyActionLabel}
                        </Button>
                      ) : null}
                    </CardContent>
                  </Card>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8 space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full max-w-xl">
                <label
                  htmlFor="public-projects-search"
                  className="sr-only"
                >
                  Search Buffalo projects
                </label>
                <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="public-projects-search"
                  type="text"
                  placeholder="Search Buffalo projects, builders, or ideas…"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="h-12 rounded-full border-white/10 bg-white/5 pl-12 pr-12 text-sm shadow-[0_18px_40px_-22px_rgba(15,23,42,0.65)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a]"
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

              <div className="hidden flex-wrap items-center gap-3 lg:flex">
                {renderSortSelect("w-[220px] rounded-full border-white/10 bg-white/5 text-sm")}
                <Button
                  type="button"
                  variant="tertiary"
                  size="sm"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={resetFilters}
                >
                  Clear filters
                </Button>
              </div>
            </div>

            <div className="hidden flex-col gap-6 lg:flex">
              {filtersContent}
            </div>

            <Sheet
              open={isMobileFiltersOpen}
              onOpenChange={setIsMobileFiltersOpen}
            >
              <div className="flex items-center gap-3 lg:hidden">
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    className="rounded-full px-5 text-sm"
                  >
                    Filters &amp; Sort
                  </Button>
                </SheetTrigger>
                <Button
                  type="button"
                  variant="tertiary"
                  size="sm"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={() => {
                    resetFilters();
                    setIsMobileFiltersOpen(false);
                  }}
                >
                  Reset
                </Button>
              </div>
              <SheetContent
                side="bottom"
                className="h-[75vh] overflow-y-auto border-t border-white/10 bg-[#05060a]"
              >
                <SheetHeader className="text-left">
                  <SheetTitle className="font-display text-lg text-foreground">
                    Filter projects
                  </SheetTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Tailor Buffalo’s directory to what matters right now.
                  </p>
                </SheetHeader>
                <div className="mt-6 flex flex-col gap-6">
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                      Sort
                    </p>
                    {renderSortSelect("w-full rounded-full border-white/10 bg-white/5 text-sm")}
                  </div>
                  {filtersContent}
                  <div className="flex items-center justify-between">
                    <SheetClose asChild>
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        className="rounded-full px-5 text-sm"
                        onClick={() => {
                          resetFilters();
                        }}
                      >
                        Clear filters
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        className="rounded-full px-5 text-sm"
                      >
                        Apply
                      </Button>
                    </SheetClose>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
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
                  className="rounded-3xl border-white/10 bg-white/5 p-6 animate-pulse"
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
              className="flex flex-col items-center gap-6 rounded-3xl border-white/10 bg-white/5 py-16 text-center"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary shadow-[0_24px_45px_-28px_rgba(59,130,246,0.55)] animate-pulse">
                <Rocket className="h-7 w-7" aria-hidden />
              </div>
              <p className={cn(headingStyles({ level: "h3", weight: "semibold", align: "center" }), "text-balance")}>
                No projects match your filters… yet.
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Adjust your search, remove a few tags, or clear filters to see more
                of Buffalo’s builders. Ready to contribute? Share your own project.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="rounded-full px-5 text-sm"
                  onClick={() => router.push("/signup")}
                >
                  Share a project
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="secondary"
                  className="rounded-full px-5 text-sm"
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
                      className="group flex h-full flex-col justify-between rounded-3xl border-white/10 bg-white/5 p-6 shadow-[0_20px_50px_-32px_rgba(15,23,42,0.8)] transition-all duration-300 hover:-translate-y-2 hover:border-primary/50 hover:bg-white/10 hover:shadow-[0_34px_75px_-28px_rgba(59,130,246,0.6)]"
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
                        <CardTitle
                          className={cn(
                            headingStyles({ level: "h3", weight: "semibold" }),
                            "text-left text-lg sm:text-xl"
                          )}
                        >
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
                          type="button"
                          variant="primary"
                          size="md"
                          className="rounded-full px-5 text-sm"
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
                            type="button"
                            size="sm"
                            variant="tertiary"
                            className="gap-2 text-sm"
                            onClick={() => {
                              void window.open(project.publicLink ?? "", "_blank", "noopener");
                            }}
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden />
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
                    type="button"
                    variant="secondary"
                    size="md"
                    className="rounded-full px-6 text-sm"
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
