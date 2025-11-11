"use client";

import { Sparkles, Search, Filter, Plus } from "@/icons";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge, Button, Card, Input, STAGE_COLORS } from "@/components/unified";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import type { Workspace, ProjectStage } from "@/types";

const STAGE_OPTIONS: { value: ProjectStage | "all"; label: string }[] = [
  { value: "all", label: "All Stages" },
  { value: "idea", label: "Idea" },
  { value: "building", label: "Building" },
  { value: "testing", label: "Testing" },
  { value: "launching", label: "Launching" },
  { value: "scaling", label: "Scaling" },
];

export function ShowcaseGalleryScreen() {
  const [projects, setProjects] = useState<Workspace[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<ProjectStage | "all">("all");
  const [locationFilter, setLocationFilter] = useState<
    "all" | "buffalo" | "remote" | "hybrid"
  >("all");

  // Load showcase projects
  useEffect(() => {
    const loadProjects = async () => {
      setIsLoading(true);
      try {
        // Fetch user's showcase projects (both public and private)
        const allWorkspaces = await firebaseDatabase.getUserWorkspaces();
        // Filter for showcase-type projects
        const showcaseProjects = allWorkspaces.filter(
          (w) => w.projectType === "showcase",
        );
        setProjects(showcaseProjects);
        setFilteredProjects(showcaseProjects);
      } catch (error) {
        console.error("Error loading showcase projects:", error);
        setProjects([]);
        setFilteredProjects([]);
      } finally {
        setIsLoading(false);
      }
    };

    void loadProjects();
  }, []);

  // Apply filters
  useEffect(() => {
    let filtered = [...projects];

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.projectName.toLowerCase().includes(query) ||
          p.description?.toLowerCase().includes(query) ||
          p.oneLiner?.toLowerCase().includes(query) ||
          p.tags?.some((tag) => tag.toLowerCase().includes(query)),
      );
    }

    // Stage filter
    if (stageFilter !== "all") {
      filtered = filtered.filter((p) => p.stage === stageFilter);
    }

    // Location filter
    if (locationFilter !== "all") {
      filtered = filtered.filter((p) => p.location === locationFilter);
    }

    setFilteredProjects(filtered);
  }, [searchQuery, stageFilter, locationFilter, projects]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      <div className="mx-auto max-w-7xl px-4 py-12">
        {/* Header */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
                <Sparkles className="h-8 w-8 text-primary" />
                Showcase Gallery
              </h1>
              <p className="text-lg text-muted-foreground">
                Discover innovative projects from the Buffalo entrepreneurship
                community
              </p>
            </div>
            <Link href="/showcase/new">
              <Button size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Create Showcase
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-8">
            <Card className="p-4">
              <div className="text-2xl font-bold">{projects.length}</div>
              <div className="text-sm text-muted-foreground">
                Total Projects
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold">
                {projects.filter((p) => p.buffaloAffiliated).length}
              </div>
              <div className="text-sm text-muted-foreground">Buffalo-based</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold">
                {new Set(projects.flatMap((p) => p.tags || [])).size}
              </div>
              <div className="text-sm text-muted-foreground">Categories</div>
            </Card>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-8 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects by name, description, or tags..."
              className="pl-10 h-12"
            />
          </div>

          {/* Stage and Location Filters */}
          <div className="flex gap-4">
            <div className="flex-1">
              <Select
                value={stageFilter}
                onValueChange={(value) =>
                  setStageFilter(value as ProjectStage | "all")
                }
              >
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4" />
                    <SelectValue placeholder="Filter by stage" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {STAGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1">
              <Select
                value={locationFilter}
                onValueChange={(value) =>
                  setLocationFilter(value as typeof locationFilter)
                }
              >
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4" />
                    <SelectValue placeholder="Filter by location" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  <SelectItem value="buffalo">Buffalo-based</SelectItem>
                  <SelectItem value="remote">Remote</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active filters indicator */}
          {(searchQuery ||
            stageFilter !== "all" ||
            locationFilter !== "all") && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>
                Showing {filteredProjects.length} of {projects.length} projects
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStageFilter("all");
                  setLocationFilter("all");
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
        </div>

        {/* Projects Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="p-6 animate-pulse">
                <div className="h-40 bg-muted rounded mb-4" />
                <div className="h-6 bg-muted rounded mb-2" />
                <div className="h-4 bg-muted rounded w-2/3" />
              </Card>
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="text-muted-foreground mb-4">
              {projects.length === 0
                ? "No showcase projects yet. Be the first to create one!"
                : "No projects match your filters. Try adjusting your search."}
            </div>
            <Link href="/showcase/new">
              <Button>Create First Showcase Project</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project) => (
              <Link
                key={project.id}
                href={`/showcase/${project.code}`}
                className="group"
              >
                <Card className="p-6 hover:shadow-lg transition-all duration-200 h-full flex flex-col group-hover:border-primary/50">
                  {/* Project Header */}
                  <div className="mb-4">
                    <h3 className="text-xl font-semibold mb-2 group-hover:text-primary transition-colors line-clamp-2">
                      {project.projectName}
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      {project.stage && (
                        <Badge
                          variant="secondary"
                          className={`text-xs ${STAGE_COLORS[project.stage] || ""}`}
                        >
                          {project.stage}
                        </Badge>
                      )}
                      {project.buffaloAffiliated && (
                        <Badge variant="outline" className="text-xs">
                          🦬 Buffalo
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* One-liner */}
                  {project.oneLiner && (
                    <p className="text-sm font-medium text-muted-foreground mb-3 line-clamp-2">
                      {project.oneLiner}
                    </p>
                  )}

                  {/* Description */}
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-3 flex-1">
                    {project.description}
                  </p>

                  {/* Tags */}
                  {project.tags && project.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {project.tags.slice(0, 3).map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="text-xs bg-muted/50"
                        >
                          {tag}
                        </Badge>
                      ))}
                      {project.tags.length > 3 && (
                        <Badge
                          variant="outline"
                          className="text-xs bg-muted/50"
                        >
                          +{project.tags.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="text-xs text-muted-foreground pt-4 border-t">
                    <div className="flex items-center justify-between">
                      <span>Code: {project.code}</span>
                      <span>
                        {project.lastModified
                          ? new Date(project.lastModified).toLocaleDateString()
                          : "Recently"}
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
