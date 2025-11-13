"use client";

import { m } from "framer-motion";
import { useEffect, useState, useMemo } from "react";

import { FilterBar } from "./FilterBar";
import { MatchesSection } from "./MatchesSection";

import { ProjectCardGallery } from "@/components/projects/ProjectCardGallery";
import { Button } from "@/components/unified";
import { Sparkles, Loader2, TrendingUp, Users, Briefcase } from "@/icons";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { calculateMatches } from "@/services/matchingService";
import { useAuthStore } from "@/stores/authStore";
import { useGalleryStore } from "@/stores/galleryStore";
import type { Workspace } from "@/types";

/**
 * GalleryScreen - Community project discovery
 *
 * Portfolio-first showcase of public projects with:
 * - Hero section with community stats
 * - Personalized matches (user.asks → project.gives)
 * - Advanced filtering (category, stage, gives/asks, location)
 * - Infinite scroll gallery grid
 */
export function GalleryScreen() {
  const { user } = useAuthStore();
  const { filters, sortBy } = useGalleryStore();

  // Data state
  const [allWorkspaces, setAllWorkspaces] = useState<Workspace[]>([]);
  const [userAsks, setUserAsks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState({
    totalProjects: 0,
    activeBuilders: 0,
    recentActivity: 0,
  });

  // Fetch all public workspaces
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        setError(null);

        // Fetch public workspaces
        const result = await firebaseDatabase.getPublicWorkspaces({
          limit: 100, // TODO: Implement proper pagination
        });

        setAllWorkspaces(result);

        // Calculate stats
        const uniqueCreators = new Set(
          result.map((w: Workspace) => w.creator).filter(Boolean),
        );
        const recentCount = result.filter((w: Workspace) => {
          if (!w.publishedAt) {
            return false;
          }
          const publishedDate = new Date(w.publishedAt);
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          return publishedDate > thirtyDaysAgo;
        }).length;

        setStats({
          totalProjects: result.length,
          activeBuilders: uniqueCreators.size,
          recentActivity: recentCount,
        });

        // Fetch user's asks from their workspaces
        if (user) {
          try {
            const userWorkspaces = await firebaseDatabase.getUserWorkspaces(
              user.uid,
            );
            const allAsks = userWorkspaces.flatMap((w: Workspace) =>
              Array.isArray(w.asks) ? w.asks : [],
            );
            const uniqueAsks = Array.from(
              new Set(
                allAsks.filter((a): a is string => typeof a === "string"),
              ),
            );
            setUserAsks(uniqueAsks);
          } catch (userError: unknown) {
            console.error("Failed to fetch user asks:", userError);
            // Don't block main flow if user asks fail
          }
        }
      } catch (err) {
        console.error("Failed to fetch public workspaces:", err);
        setError("Failed to load projects. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    void fetchData();
  }, [user]);

  // Client-side filtering and sorting
  const filteredWorkspaces = useMemo(() => {
    let result = [...allWorkspaces];

    // Search query
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      result = result.filter(
        (w) =>
          w.projectName.toLowerCase().includes(query) ||
          w.oneLiner?.toLowerCase().includes(query) ||
          w.creator?.toLowerCase().includes(query) ||
          w.description?.toLowerCase().includes(query),
      );
    }

    // Category filter
    if (filters.category !== "all") {
      result = result.filter((w) => w.category === filters.category);
    }

    // Stage filter
    if (filters.stages.length > 0) {
      result = result.filter(
        (w) => w.stage && filters.stages.includes(w.stage),
      );
    }

    // Location filter
    if (filters.location !== "all") {
      if (filters.location === "buffalo") {
        result = result.filter((w) => w.buffaloAffiliated === true);
      } else if (filters.location === "remote") {
        result = result.filter((w) => w.location === "remote");
      }
    }

    // Gives filter
    if (filters.gives.length > 0) {
      result = result.filter((w) => {
        if (!w.gives || w.gives.length === 0) {
          return false;
        }
        return filters.gives.some((filterGive) =>
          w.gives!.some(
            (workspaceGive) =>
              workspaceGive.toLowerCase() === filterGive.toLowerCase(),
          ),
        );
      });
    }

    // Asks filter
    if (filters.asks.length > 0) {
      result = result.filter((w) => {
        if (!w.asks || w.asks.length === 0) {
          return false;
        }
        return filters.asks.some((filterAsk) =>
          w.asks!.some(
            (workspaceAsk) =>
              workspaceAsk.toLowerCase() === filterAsk.toLowerCase(),
          ),
        );
      });
    }

    // Sorting
    switch (sortBy) {
      case "recent":
        result.sort((a, b) => {
          const aDate = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
          const bDate = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
          return bDate - aDate;
        });
        break;
      case "popular":
        result.sort((a, b) => (b.views || 0) - (a.views || 0));
        break;
      case "comments":
        result.sort((a, b) => (b.commentCount || 0) - (a.commentCount || 0));
        break;
      case "trending":
        // Simple trending: recent views weighted
        result.sort((a, b) => {
          const aScore = (a.views || 0) + (a.commentCount || 0) * 2;
          const bScore = (b.views || 0) + (b.commentCount || 0) * 2;
          return bScore - aScore;
        });
        break;
    }

    return result;
  }, [allWorkspaces, filters, sortBy]);

  // Calculate matches
  const matches = useMemo(() => {
    if (userAsks.length === 0) {
      return [];
    }
    return calculateMatches(userAsks, allWorkspaces);
  }, [userAsks, allWorkspaces]);

  // Loading state
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading projects...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <div className="mb-4 flex justify-center">
            <div className="rounded-full bg-destructive/10 p-4">
              <Sparkles className="h-8 w-8 text-destructive" />
            </div>
          </div>
          <h2 className="mb-2 text-xl font-bold text-foreground">
            Something went wrong
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">{error}</p>
          <Button
            onClick={() => window.location.reload()}
            variant="outline"
            size="sm"
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="border-b border-white/[0.06] bg-gradient-to-b from-primary/5 to-background py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-8 flex items-center gap-3">
            <div className="rounded-full bg-primary/10 p-3">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                Discover Projects
              </h1>
              <p className="mt-2 text-lg text-muted-foreground">
                Browse and connect with builders in the Buffalo community
              </p>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <m.div
              className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 backdrop-blur-sm"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="rounded-lg bg-primary/10 p-3">
                <Briefcase className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-foreground">
                  {stats.totalProjects}
                </div>
                <div className="text-sm text-muted-foreground">
                  Active Projects
                </div>
              </div>
            </m.div>

            <m.div
              className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 backdrop-blur-sm"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="rounded-lg bg-green-500/10 p-3">
                <Users className="h-6 w-6 text-green-400" />
              </div>
              <div>
                <div className="text-2xl font-bold text-foreground">
                  {stats.activeBuilders}
                </div>
                <div className="text-sm text-muted-foreground">
                  Active Builders
                </div>
              </div>
            </m.div>

            <m.div
              className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 backdrop-blur-sm"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <div className="rounded-lg bg-blue-500/10 p-3">
                <TrendingUp className="h-6 w-6 text-blue-400" />
              </div>
              <div>
                <div className="text-2xl font-bold text-foreground">
                  {stats.recentActivity}
                </div>
                <div className="text-sm text-muted-foreground">
                  Published This Month
                </div>
              </div>
            </m.div>
          </div>
        </div>
      </section>

      {/* Matches Section */}
      {matches.length > 0 && <MatchesSection matches={matches} />}

      {/* Filter Bar */}
      <FilterBar />

      {/* Gallery Grid */}
      <section className="py-12">
        <div className="mx-auto max-w-7xl px-6">
          {filteredWorkspaces.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] p-12 text-center">
              <Sparkles className="mb-4 h-12 w-12 text-muted-foreground/40" />
              <h3 className="mb-2 text-lg font-semibold text-foreground">
                No projects found
              </h3>
              <p className="mb-4 max-w-md text-sm text-muted-foreground">
                Try adjusting your filters to see more results.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => useGalleryStore.getState().clearFilters()}
              >
                Clear Filters
              </Button>
            </div>
          ) : (
            /* Project Grid */
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredWorkspaces.map((workspace, index) => (
                <ProjectCardGallery
                  key={workspace.code}
                  workspace={workspace}
                  animationDelay={index * 0.05}
                />
              ))}
            </div>
          )}

          {/* Load More (TODO: Implement proper pagination) */}
          {filteredWorkspaces.length > 0 && allWorkspaces.length >= 100 && (
            <div className="mt-8 flex justify-center">
              <Button variant="outline" size="lg" disabled>
                Load More (Coming Soon)
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
