"use client";

import type { DocumentSnapshot } from "firebase/firestore";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";

import { FilterBar } from "./FilterBar";
import { MatchesSection } from "./MatchesSection";

import { ProjectCardGallery } from "@/components/projects/ProjectCardGallery";
import { Button } from "@/components/unified";
import { Loader2 } from "@/icons";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { calculateMatches } from "@/services/matchingService";
import { useAuthStore } from "@/stores/authStore";
import { useGalleryStore } from "@/stores/galleryStore";
import type { ProjectCategory, Workspace } from "@/types";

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

  // Pagination state
  const [allWorkspaces, setAllWorkspaces] = useState<Workspace[]>([]);
  const [userAsks, setUserAsks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const observerTarget = useRef<HTMLDivElement>(null);

  // Track previous filters to detect changes
  const prevFiltersRef = useRef(filters);

  // Fetch workspaces with pagination
  const fetchWorkspaces = useCallback(
    async (reset = false) => {
      try {
        if (reset) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
        setError(null);

        // Map gallery filters to server-side filters
        const serverFilters: {
          limit: number;
          orderBy: "publishedAt" | "lastModified";
          orderDirection: "asc" | "desc";
          category?: ProjectCategory;
          location?: "buffalo" | "remote";
          buffaloAffiliated?: boolean;
          startAfter?: DocumentSnapshot;
        } = {
          limit: 20,
          orderBy: sortBy === "recent" ? "publishedAt" : "lastModified",
          orderDirection: "desc",
        };

        // Server-side category filter
        if (filters.category && filters.category !== "all") {
          serverFilters.category = filters.category;
        }

        // Server-side location filter
        if (filters.location && filters.location !== "all") {
          if (filters.location === "buffalo") {
            serverFilters.buffaloAffiliated = true;
          } else if (filters.location === "remote") {
            serverFilters.location = "remote";
          }
        }

        // Add cursor for pagination (not on reset)
        if (!reset && cursor) {
          serverFilters.startAfter = cursor;
        }

        const result =
          await firebaseDatabase.getPublicWorkspacesPage(serverFilters);

        if (reset) {
          setAllWorkspaces(result.workspaces);
        } else {
          setAllWorkspaces((prev) => [...prev, ...result.workspaces]);
        }

        setHasMore(result.hasMore);
        setCursor(result.cursor || null);
      } catch (err) {
        console.error("Failed to fetch public workspaces:", err);
        setError("Failed to load projects. Please try again.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [cursor, filters.category, filters.location, sortBy],
  );

  // Fetch user's asks for matches
  useEffect(() => {
    async function fetchUserAsks() {
      if (user) {
        try {
          const userWorkspaces = await firebaseDatabase.getUserWorkspaces(
            user.uid,
          );
          const allAsks = userWorkspaces.flatMap((w: Workspace) =>
            Array.isArray(w.asks) ? w.asks : [],
          );
          const uniqueAsks = Array.from(
            new Set(allAsks.filter((a): a is string => typeof a === "string")),
          );
          setUserAsks(uniqueAsks);
        } catch (userError: unknown) {
          console.error("Failed to fetch user asks:", userError);
        }
      }
    }

    void fetchUserAsks();
  }, [user]);

  // Initial load
  useEffect(() => {
    void fetchWorkspaces(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset and refetch when server-side filters change
  useEffect(() => {
    const filtersChanged =
      prevFiltersRef.current.category !== filters.category ||
      prevFiltersRef.current.location !== filters.location;

    if (filtersChanged) {
      prevFiltersRef.current = filters;
      setCursor(null);
      void fetchWorkspaces(true);
    }
  }, [filters.category, filters.location, fetchWorkspaces]);

  // Infinite scroll: load more when user scrolls near bottom
  const loadMore = useCallback(() => {
    if (!loadingMore && !loading && hasMore) {
      void fetchWorkspaces(false);
    }
  }, [loadingMore, loading, hasMore, fetchWorkspaces]);

  // IntersectionObserver for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0.1, rootMargin: "200px" },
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
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
              Discover Projects
            </h1>
            <p className="mt-2 text-lg text-muted-foreground">
              Browse and connect with builders in the Buffalo community
            </p>
          </div>
        </div>
      </section>

      {/* Matches Section */}
      {matches.length > 0 && <MatchesSection matches={matches} />}

      {/* Filter Bar */}
      <FilterBar resultsCount={filteredWorkspaces.length} />

      {/* Gallery Grid */}
      <section className="py-12">
        <div className="mx-auto max-w-7xl px-6">
          {filteredWorkspaces.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] p-12 text-center">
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
            <>
              {/* Project Grid */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredWorkspaces.map((workspace, index) => (
                  <ProjectCardGallery
                    key={workspace.code}
                    workspace={workspace}
                    animationDelay={index * 0.05}
                  />
                ))}
              </div>

              {/* Infinite Scroll Loading Indicator */}
              <div ref={observerTarget} className="mt-12 flex justify-center">
                {loadingMore && (
                  <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading more projects...</span>
                  </div>
                )}
                {!loadingMore && !hasMore && filteredWorkspaces.length > 0 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-muted-foreground font-medium">
                      You've seen all {filteredWorkspaces.length} projects ✨
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
