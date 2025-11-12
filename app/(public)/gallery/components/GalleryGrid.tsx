"use client";

import type { DocumentSnapshot } from "firebase/firestore";
import { m } from "framer-motion";
import { Briefcase, Calendar, Lightbulb, Loader2, MapPin, Search, X } from "@/icons";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Input,
  STAGE_COLORS,
} from "@/components/unified";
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
  const [selectedProjectType, setSelectedProjectType] = useState<"all" | "showcase" | "workspace">("all");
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
      console.error("Failed to load gallery projects:", error);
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
      if (selectedLocation === "remote" && project.location === "buffalo") {
        return false;
      }
    }

    // Project type filter
    if (selectedProjectType !== "all") {
      if (project.projectType !== selectedProjectType) {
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
          <p className="text-sm text-muted-foreground">
            Loading gallery projects...
          </p>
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
    <div className="w-full max-w-7xl mx-auto px-4 py-12">
      {/* Header */}
      <div className="mb-12 text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl mb-4">
          Community Gallery
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Discover what Buffalo builders are creating. {projects.length}{" "}
          {projects.length === 1 ? "project" : "projects"} published.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-8 space-y-4">
        {/* Search */}
        <div className="relative max-w-md mx-auto">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none z-10" />
          <Input
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-10 transition-shadow duration-300 focus:shadow-lg focus:shadow-blue-500/20"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-blue-400 transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap gap-2 justify-center">
          <Button
            variant={selectedLocation === null ? "default" : "ghost"}
            size="sm"
            onClick={() => setSelectedLocation(null)}
            className={cn(
              "transition-all duration-300",
              selectedLocation === null && "shadow-lg shadow-blue-500/20",
              selectedLocation !== null && "hover:border-blue-500/30",
            )}
          >
            All Locations
          </Button>
          <Button
            variant={selectedLocation === "buffalo" ? "default" : "ghost"}
            size="sm"
            onClick={() =>
              setSelectedLocation(
                selectedLocation === "buffalo" ? null : "buffalo",
              )
            }
            className={cn(
              "transition-all duration-300",
              selectedLocation === "buffalo" && "shadow-lg shadow-blue-500/20",
              selectedLocation !== "buffalo" && "hover:border-blue-500/30",
            )}
          >
            <MapPin className="mr-1 h-3 w-3" />
            Buffalo
          </Button>
          <Button
            variant={selectedLocation === "remote" ? "default" : "ghost"}
            size="sm"
            onClick={() =>
              setSelectedLocation(
                selectedLocation === "remote" ? null : "remote",
              )
            }
            className={cn(
              "transition-all duration-300",
              selectedLocation === "remote" && "shadow-lg shadow-blue-500/20",
              selectedLocation !== "remote" && "hover:border-blue-500/30",
            )}
          >
            Remote
          </Button>
        </div>

        {/* Project Type Filter */}
        <div className="flex flex-wrap gap-2 justify-center">
          <Button
            variant={selectedProjectType === "all" ? "default" : "ghost"}
            size="sm"
            onClick={() => setSelectedProjectType("all")}
            className={cn(
              "transition-all duration-300",
              selectedProjectType === "all" && "shadow-lg shadow-blue-500/20",
              selectedProjectType !== "all" && "hover:border-blue-500/30",
            )}
          >
            All Projects
          </Button>
          <Button
            variant={selectedProjectType === "showcase" ? "default" : "ghost"}
            size="sm"
            onClick={() =>
              setSelectedProjectType(
                selectedProjectType === "showcase" ? "all" : "showcase",
              )
            }
            className={cn(
              "transition-all duration-300",
              selectedProjectType === "showcase" && "shadow-lg shadow-blue-500/20",
              selectedProjectType !== "showcase" && "hover:border-blue-500/30",
            )}
          >
            <Lightbulb className="mr-1 h-3 w-3" />
            Showcases
          </Button>
          <Button
            variant={selectedProjectType === "workspace" ? "default" : "ghost"}
            size="sm"
            onClick={() =>
              setSelectedProjectType(
                selectedProjectType === "workspace" ? "all" : "workspace",
              )
            }
            className={cn(
              "transition-all duration-300",
              selectedProjectType === "workspace" && "shadow-lg shadow-blue-500/20",
              selectedProjectType !== "workspace" && "hover:border-blue-500/30",
            )}
          >
            <Briefcase className="mr-1 h-3 w-3" />
            Workspaces
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 justify-center">
          <Button
            variant={selectedStage === null ? "default" : "ghost"}
            size="sm"
            onClick={() => setSelectedStage(null)}
            className={cn(
              "transition-all duration-300",
              selectedStage === null && "shadow-lg shadow-blue-500/20",
              selectedStage !== null && "hover:border-blue-500/30",
            )}
          >
            All Stages
          </Button>
          {stageOptions.map((option) => (
            <Button
              key={option.value}
              variant={selectedStage === option.value ? "default" : "ghost"}
              size="sm"
              onClick={() =>
                setSelectedStage(
                  selectedStage === option.value ? null : option.value,
                )
              }
              className={cn(
                "transition-all duration-300",
                selectedStage === option.value && "shadow-lg shadow-blue-500/20",
                selectedStage !== option.value && "hover:border-blue-500/30",
              )}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      {(searchQuery || selectedStage || selectedLocation || selectedProjectType !== "all") && (
        <div className="mb-6 text-center">
          <p className="text-sm text-muted-foreground">
            {filteredProjects.length === 0
              ? "No projects match your filters"
              : `Showing ${filteredProjects.length} ${filteredProjects.length === 1 ? "project" : "projects"}`}
          </p>
        </div>
      )}

      {/* Project Grid */}
      {filteredProjects.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects
              .filter((project) => project.slug) // Only show projects with slugs
              .map((project, index) => (
                <m.div
                  key={project.code}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05, duration: 0.4 }}
                >
                  <Link href={`/p/${project.slug}`}>
                    <Card className="group h-full p-6 hover:border-blue-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/10 hover:scale-[1.02]">
                      <div className="flex items-start justify-between mb-3 gap-2">
                        {project.stage && (
                          <Badge
                            className={cn(
                              "text-xs px-2 py-1 border",
                              STAGE_COLORS[
                                project.stage as keyof typeof STAGE_COLORS
                              ]?.className || STAGE_COLORS.idea.className,
                            )}
                          >
                            {project.stage.charAt(0).toUpperCase() +
                              project.stage.slice(1)}
                          </Badge>
                        )}
                        {project.location === "buffalo" && (
                          <Badge className={cn("text-xs px-2 py-1 border", STAGE_COLORS.idea.className)}>
                            <MapPin className="h-3 w-3 mr-1" />
                            Buffalo
                          </Badge>
                        )}
                      </div>

                      <CardTitle className="mb-2 group-hover:text-blue-400 transition-colors line-clamp-2">
                        {project.projectName || "Untitled Project"}
                      </CardTitle>

                      <CardDescription className="line-clamp-3 mb-4">
                        {project.oneLiner ||
                          project.description ||
                          "Building something new..."}
                      </CardDescription>

                      {project.tags && project.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-4">
                          {project.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="text-xs px-2 py-1 rounded bg-neutral-800 text-neutral-400"
                            >
                              {tag}
                            </span>
                          ))}
                          {project.tags.length > 3 && (
                            <span className="text-xs px-2 py-1 rounded bg-neutral-800 text-neutral-400">
                              +{project.tags.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {project.publishedAt && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {new Date(project.publishedAt).toLocaleDateString()}
                        </div>
                      )}
                    </Card>
                  </Link>
                </m.div>
              ))}
          </div>

          {/* Infinite scroll trigger and loading indicator */}
          <div ref={observerTarget} className="flex justify-center py-8">
            {loadingMore && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading more projects...</span>
              </div>
            )}
            {!loadingMore && !hasMore && projects.length > 20 && (
              <p className="text-sm text-muted-foreground">
                You've reached the end! ✨
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="text-center py-16">
          <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">
            No projects match your search criteria
          </p>
          <Button
            variant="ghost"
            className="mt-4"
            onClick={() => {
              setSearchQuery("");
              setSelectedStage(null);
              setSelectedLocation(null);
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}
