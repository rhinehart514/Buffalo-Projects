"use client";

import type { DocumentSnapshot } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectCardSkeletonGrid } from "@/components/projects/ProjectCardSkeleton";
import { Button } from "@/components/unified";
import { Loader2, MapPin, Search, X } from "@/icons";
import { cn } from "@/lib/utils";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import type { Workspace } from "@/types";

interface GalleryGridProps {
  initialProjects?: Workspace[];
}

export function GalleryGrid({ initialProjects = [] }: GalleryGridProps) {
  const [projects, setProjects] = useState<Workspace[]>(initialProjects);
  const [loading, setLoading] = useState(!initialProjects.length);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const observerTarget = useRef<HTMLDivElement>(null);

  const loadProjects = async (reset = true) => {
    try {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const {
        projects: loadedProjects,
        hasMore: moreAvailable,
        cursor: nextCursor,
      } = await firebaseDatabase.getPublicProjects({
        limit: 20,
        orderBy: "publishedAt",
        direction: "desc",
        ...(reset ? {} : { cursor: cursor || undefined }),
      });

      if (reset) {
        setProjects(loadedProjects);
      } else {
        setProjects((prev) => [...prev, ...loadedProjects]);
      }

      setHasMore(moreAvailable ?? false);
      setCursor(nextCursor || null);
    } catch (error) {
      console.error("Failed to load explore projects:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMore = useCallback(() => {
    if (!loadingMore && !loading && hasMore) {
      void loadProjects(false);
    }
  }, [loadingMore, loading, hasMore, cursor]);

  useEffect(() => {
    if (initialProjects.length === 0) {
      void loadProjects();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProjects.length]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0.1, rootMargin: "100px" },
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [loadMore]);

  // Filter projects
  const filteredProjects = projects.filter((project) => {
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        project.projectName.toLowerCase().includes(query) ||
        project.description?.toLowerCase().includes(query) ||
        project.oneLiner?.toLowerCase().includes(query) ||
        project.tags?.some((tag) => tag.toLowerCase().includes(query));

      if (!matchesSearch) {
        return false;
      }
    }

    // Stage filter
    if (selectedStage && project.stage !== selectedStage) {
      return false;
    }

    // Location filter
    if (selectedLocation) {
      if (selectedLocation === "buffalo" && project.location !== "buffalo") {
        return false;
      }
      if (selectedLocation === "other" && project.location === "buffalo") {
        return false;
      }
    }

    return true;
  });

  const stageOptions = [
    { value: "idea", label: "Idea" },
    { value: "research", label: "Research" },
    { value: "planning", label: "Planning" },
    { value: "building", label: "Building" },
    { value: "testing", label: "Testing" },
    { value: "launching", label: "Launching" },
    { value: "scaling", label: "Scaling" },
  ];

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading projects...</p>
        </div>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-600/20 border border-blue-500/30 mb-6">
            <Search className="w-8 h-8 text-blue-400" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-3">
            Be the first Buffalo builder
          </h3>
          <p className="text-neutral-400 mb-8">
            Start your project today. Document your journey. Show other
            entrepreneurs that building in public works.
          </p>
          <Link href="/signup">
            <Button variant="primary" size="lg">
              Share your project →
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-6 py-16">
      {/* Header */}
      <div className="mb-16 text-center space-y-4">
        <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight bg-gradient-to-br from-white via-white to-neutral-400 bg-clip-text text-transparent">
          What's Building in Buffalo
        </h1>
        <p className="text-base sm:text-lg text-neutral-400 max-w-2xl mx-auto leading-relaxed">
          Discover what Buffalo builders are creating.{" "}
          <span className="text-white font-medium">{projects.length}</span>{" "}
          {projects.length === 1 ? "project" : "projects"} live.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-14 space-y-6">
        {/* Search */}
        <div className="relative max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-500 pointer-events-none z-10" />
          <input
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-10 h-13 text-base bg-white/[0.02] border border-white/[0.08] rounded-xl text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/[0.20] focus:bg-white/[0.04] transition-all duration-200"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-neutral-500 hover:text-white transition-colors z-10 p-1.5 rounded-lg hover:bg-white/[0.08]"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-col items-center gap-5">
          {/* Location Filters */}
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
              Location
            </span>
            <button
              onClick={() =>
                setSelectedLocation(
                  selectedLocation === "buffalo" ? null : "buffalo",
                )
              }
              className={cn(
                "px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200",
                selectedLocation === "buffalo"
                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/30 shadow-sm"
                  : "bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05] hover:text-white border border-white/[0.06] hover:border-white/[0.12]",
              )}
            >
              <MapPin className="inline-block w-3 h-3 mr-1.5 -mt-0.5" />
              Buffalo
            </button>
            <button
              onClick={() =>
                setSelectedLocation(
                  selectedLocation === "other" ? null : "other",
                )
              }
              className={cn(
                "px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200",
                selectedLocation === "other"
                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/30 shadow-sm"
                  : "bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05] hover:text-white border border-white/[0.06] hover:border-white/[0.12]",
              )}
            >
              Remote
            </button>
          </div>

          {/* Stage Filters */}
          <div className="flex items-center gap-2 flex-wrap justify-center max-w-3xl">
            <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
              Stage
            </span>
            {stageOptions.map((option) => (
              <button
                key={option.value}
                onClick={() =>
                  setSelectedStage(
                    selectedStage === option.value ? null : option.value,
                  )
                }
                className={cn(
                  "px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200",
                  selectedStage === option.value
                    ? "bg-blue-500/10 text-blue-400 border border-blue-500/30 shadow-sm"
                    : "bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05] hover:text-white border border-white/[0.06] hover:border-white/[0.12]",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Active Filters Summary */}
          {(selectedLocation || selectedStage || searchQuery) && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedStage(null);
                setSelectedLocation(null);
              }}
              className="text-xs text-neutral-500 hover:text-white transition-colors flex items-center gap-1.5 group mt-1"
            >
              <X className="h-3 w-3 group-hover:rotate-90 transition-transform duration-200" />
              Clear filters
            </button>
          )}
        </div>
      </div>


      {/* Project Grid */}
      {loading ? (
        <ProjectCardSkeletonGrid
          count={6}
          variant="medium"
          columns={{ sm: 1, md: 2, lg: 3 }}
        />
      ) : filteredProjects.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProjects
              .filter((project) => project.slug) // Only show projects with slugs
              .map((project, index) => (
                <ProjectCard
                  key={project.code}
                  workspace={project}
                  variant="medium"
                  context="public"
                  animationDelay={index * 0.05}
                />
              ))}
          </div>

          {/* Infinite scroll trigger and loading indicator */}
          <div ref={observerTarget} className="flex justify-center py-12">
            {loadingMore && (
              <div className="flex items-center gap-2.5 text-sm text-neutral-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading more projects...</span>
              </div>
            )}
            {!loadingMore && !hasMore && (
              <div className="text-center py-4">
                <p className="text-sm text-neutral-500 font-medium">
                  You've seen them all ✨
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="text-center py-16">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/[0.02] border border-white/[0.08] mb-6">
            <Search className="w-7 h-7 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">
            No projects found
          </h3>
          <p className="text-muted-foreground mb-6">
            Try adjusting your filters or search terms
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedStage(null);
              setSelectedLocation(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-white/[0.03] text-foreground hover:bg-white/[0.06] border border-white/[0.08] hover:border-white/[0.15] transition-all duration-200"
          >
            <X className="h-3 w-3" />
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );
}
