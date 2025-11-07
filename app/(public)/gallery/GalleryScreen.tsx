"use client";

import {
  Filter,
  MapPin,
  RefreshCcw,
  Search,
  Sparkles,
  Tag as TagIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Skeleton } from "@/components/ui/Skeleton";
import { Badge, Button, Card, CardContent, CardTitle, Input } from "@/components/unified";
import { usePublicProjects } from "@/hooks/usePublicProjects";
import { cn } from "@/lib/utils";
import { headingStyles, bodyStyles } from "@/styles/typography";
import type { Workspace } from "@/types";

const STAGE_FILTERS = [
  { id: "idea", label: "Idea" },
  { id: "building", label: "Building" },
  { id: "testing", label: "Testing" },
  { id: "launching", label: "Launched" },
] as const;

const SORT_OPTIONS = [
  { id: "recent", label: "Recently updated" },
  { id: "alphabetical", label: "A → Z" },
  { id: "comments", label: "Most commented" },
] as const;

export function GalleryScreen() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStages, setSelectedStages] = useState<Record<string, boolean>>({
    idea: true,
    building: true,
    testing: true,
    launching: true,
  });
  const [sortMode, setSortMode] = useState<(typeof SORT_OPTIONS)[number]["id"]>(
    "recent",
  );
  const [buffaloOnly, setBuffaloOnly] = useState(false);

  const { projects, loading, hasMore, loadMore, loadingMore, refresh } =
    usePublicProjects({ limit: 60 });

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    projects.forEach((project) => {
      (project.tags ?? []).forEach((tag) => {
        if (tag.trim()) {
          tagSet.add(tag.trim());
        }
      });
    });
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const stageKeys: string[] = STAGE_FILTERS.filter(
      (stage) => selectedStages[stage.id],
    ).map((stage) => stage.id);

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const byFilters = projects.filter((project) => {
      if (stageKeys.length > 0 && project.stage) {
        if (!stageKeys.includes(project.stage as string)) {
          return false;
        }
      }

      if (buffaloOnly) {
        if (
          !project.buffaloAffiliated &&
          (project.location ?? "").toLowerCase() !== "buffalo"
        ) {
          return false;
        }
      }

      if (normalizedQuery.length > 0) {
        const haystack = [
          project.projectName,
          project.description,
          project.projectDescription,
          ...(project.tags ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }

      return true;
    });

    return [...byFilters].sort((a, b) => {
      switch (sortMode) {
        case "alphabetical": {
          return (a.projectName ?? "").localeCompare(b.projectName ?? "");
        }
        case "comments": {
          const aComments = a.commentCount ?? 0;
          const bComments = b.commentCount ?? 0;
          if (bComments === aComments) {
            return (b.lastModified ?? "").localeCompare(a.lastModified ?? "");
          }
          return bComments - aComments;
        }
        case "recent":
        default: {
          const aTime = a.lastModified
            ? new Date(a.lastModified).getTime()
            : 0;
          const bTime = b.lastModified
            ? new Date(b.lastModified).getTime()
            : 0;
          return bTime - aTime;
        }
      }
    });
  }, [projects, selectedStages, sortMode, searchQuery, buffaloOnly]);

  const toggleStage = (stageId: string) => {
    setSelectedStages((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  };

  const activeProjectCount = filteredProjects.length;

  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-white/5 bg-gradient-to-b from-black via-black to-black/60 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-10">
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground/70">
              Community Gallery
            </p>
            <h1
              className={cn(
                headingStyles({ level: "h1", weight: "bold" }),
                "text-balance",
              )}
            >
              See what Buffalo is shipping right now
            </h1>
            <p className={bodyStyles({ variant: "lead" })}>
              Browse every public project, filter by stage or tag, and leave
              thoughtful feedback. Publishing takes under two minutes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              className="rounded-full px-6"
              onClick={() => {
                window.location.href = "/signup";
              }}
            >
              Add your project
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="rounded-full px-6"
              onClick={() => {
                void refresh();
              }}
              leftIcon={<RefreshCcw className="h-4 w-4" />}
            >
              Refresh list
            </Button>
            <Badge
              variant="outline"
              className="rounded-full border-white/10 text-sm text-muted-foreground"
            >
              {activeProjectCount} public projects
            </Badge>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <FiltersBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            selectedStages={selectedStages}
            onToggleStage={toggleStage}
            sortMode={sortMode}
            onSortChange={setSortMode}
            buffaloOnly={buffaloOnly}
            onToggleBuffalo={() => setBuffaloOnly((prev) => !prev)}
            tagCount={availableTags.length}
          />

          {loading ? (
            <GallerySkeleton />
          ) : filteredProjects.length === 0 ? (
            <EmptyGalleryState onResetFilters={() => {
              setSelectedStages({
                idea: true,
                building: true,
                testing: true,
                launching: true,
              });
              setBuffaloOnly(false);
              setSearchQuery("");
              setSortMode("recent");
            }} />
          ) : (
            <>
              <div className="grid gap-6 md:grid-cols-2">
                {filteredProjects.map((project) => (
                  <GalleryProjectCard key={project.code} project={project} />
                ))}
              </div>
              {hasMore ? (
                <div className="flex justify-center">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="rounded-full px-8"
                    isLoading={loadingMore}
                    onClick={() => {
                      void loadMore();
                    }}
                  >
                    Load more projects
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

interface FiltersBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  selectedStages: Record<string, boolean>;
  onToggleStage: (stageId: string) => void;
  sortMode: (typeof SORT_OPTIONS)[number]["id"];
  onSortChange: (value: (typeof SORT_OPTIONS)[number]["id"]) => void;
  buffaloOnly: boolean;
  onToggleBuffalo: () => void;
  tagCount: number;
}

function FiltersBar({
  searchValue,
  onSearchChange,
  selectedStages,
  onToggleStage,
  sortMode,
  onSortChange,
  buffaloOnly,
  onToggleBuffalo,
  tagCount,
}: FiltersBarProps) {
  return (
    <Card className="border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-col gap-6">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
          <Input
            label="Search projects"
            placeholder="Search by project, tags, or description"
            leftIcon={<Search className="h-4 w-4" />}
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <div>
            <p className="mb-2 text-sm font-medium text-white/80">Sort by</p>
            <div className="grid grid-cols-3 gap-2">
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSortChange(option.id)}
                  className={cn(
                    "rounded-full border px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition",
                    sortMode === option.id
                      ? "border-white/80 bg-white/10 text-white"
                      : "border-white/10 text-muted-foreground hover:border-white/20",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {STAGE_FILTERS.map((stage) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => onToggleStage(stage.id)}
              className={cn(
                "rounded-full border px-4 py-2 text-xs uppercase tracking-[0.24em] transition",
                selectedStages[stage.id]
                  ? "border-white/80 bg-white/10 text-white"
                  : "border-white/10 text-muted-foreground hover:border-white/20",
              )}
            >
              {stage.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onToggleBuffalo}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs uppercase tracking-[0.24em] transition",
              buffaloOnly
                ? "border-white/80 bg-white/10 text-white"
                : "border-white/10 text-muted-foreground hover:border-white/20",
            )}
          >
            <MapPin className="h-3.5 w-3.5" />
            Buffalo only
          </button>
          <Badge variant="outline" className="rounded-full border-white/20">
            <TagIcon className="mr-1 h-3.5 w-3.5" />
            {tagCount} tags in gallery
          </Badge>
        </div>
      </div>
    </Card>
  );
}

function GalleryProjectCard({ project }: { project: Workspace }) {
  const slug = project.slug ?? project.code;
  const updatedLabel = project.lastModified
    ? new Date(project.lastModified).toLocaleDateString()
    : "Recently";
  const stageLabel = project.stage
    ? project.stage.charAt(0).toUpperCase() + project.stage.slice(1)
    : "Stage";
  const tagList = (project.tags ?? []).slice(0, 4);

  return (
    <Card variant="interactive" className="flex h-full flex-col gap-4 p-6">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="rounded-full border-white/15 text-xs">
          {stageLabel}
        </Badge>
        {project.buffaloAffiliated ? (
          <Badge className="rounded-full bg-white text-black text-xs">
            <Sparkles className="mr-1 h-3.5 w-3.5" /> Buffalo
          </Badge>
        ) : null}
      </div>

      <div className="space-y-2">
        <CardTitle className="text-2xl text-foreground">
          {project.projectName || "Untitled project"}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {project.description ||
            project.projectDescription ||
            "This builder is still drafting their description."}
        </p>
      </div>

      {tagList.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {tagList.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-3 py-1 text-xs text-muted-foreground"
            >
              <TagIcon className="h-3 w-3" />
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      <CardContent className="flex flex-col gap-3 p-0 pt-2 text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
        <span>Updated {updatedLabel}</span>
        <div className="flex flex-wrap gap-2 text-muted-foreground">
          {project.location ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {project.location}
            </span>
          ) : null}
          {typeof project.commentCount === "number" ? (
            <span>{project.commentCount} comments</span>
          ) : null}
        </div>
      </CardContent>

      <div className="flex items-center gap-3">
        <Link href={`/p/${slug}`} className="inline-flex flex-1">
          <Button className="w-full rounded-full">Open project</Button>
        </Link>
        <Button
          variant="ghost"
          className="rounded-full"
          onClick={() => {
            window.open(`/p/${slug}`, "_blank", "noopener,noreferrer");
          }}
        >
          View tab
        </Button>
      </div>
    </Card>
  );
}

function GallerySkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {Array.from({ length: 6 }).map((_, index) => (
        <Card key={index} className="border-white/5 bg-white/[0.02] p-6">
          <Skeleton className="mb-3 h-5 w-1/2" />
          <Skeleton className="mb-2 h-7 w-2/3" />
          <Skeleton className="mb-4 h-4 w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}

function EmptyGalleryState({
  onResetFilters,
}: {
  onResetFilters: () => void;
}) {
  return (
    <Card className="border-dashed border-white/10 bg-white/[0.02] p-10 text-center">
      <div className="space-y-4">
        <div className="inline-flex rounded-full border border-white/15 px-4 py-1 text-xs uppercase tracking-[0.24em] text-muted-foreground/80">
          <Filter className="mr-2 h-3.5 w-3.5" /> No matches
        </div>
        <h2 className="text-2xl font-semibold text-foreground">
          No projects match those filters
        </h2>
        <p className="text-sm text-muted-foreground">
          Try widening your stage filters or clearing the search to see all
          public projects.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            className="rounded-full px-6"
            onClick={onResetFilters}
          >
            Reset filters
          </Button>
          <Link href="/signup" className="inline-flex">
            <Button variant="ghost" className="rounded-full px-6">
              Add your own
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}
