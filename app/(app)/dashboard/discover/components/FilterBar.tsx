"use client";

import { useState } from "react";

import { Badge, Button } from "@/components/unified";
import { Search, X, Filter, ChevronDown } from "@/icons";
import { cn } from "@/lib/utils";
import { useGalleryStore } from "@/stores/galleryStore";
import type { ProjectCategory, ProjectStage } from "@/types";

const CATEGORIES: Array<{ value: ProjectCategory | "all"; label: string }> = [
  { value: "all", label: "All Categories" },
  { value: "startup", label: "Startup" },
  { value: "design", label: "Design" },
  { value: "research", label: "Research" },
  { value: "indie", label: "Indie" },
  { value: "open-source", label: "Open Source" },
  { value: "creative", label: "Creative" },
  { value: "other", label: "Other" },
];

const STAGES: Array<{ value: ProjectStage; label: string }> = [
  { value: "idea", label: "Idea" },
  { value: "research", label: "Research" },
  { value: "planning", label: "Planning" },
  { value: "building", label: "Building" },
  { value: "testing", label: "Testing" },
  { value: "launching", label: "Launching" },
  { value: "scaling", label: "Scaling" },
];

const COMMON_GIVES_ASKS = [
  "Feedback",
  "Mentorship",
  "Design Help",
  "Code Review",
  "User Testing",
  "Product Strategy",
  "Marketing",
  "Co-founder",
  "Funding",
  "Beta Users",
];

export function FilterBar() {
  const {
    filters,
    sortBy,
    setSearchQuery,
    setCategory,
    setStages,
    setLocation,
    setGives,
    setAsks,
    setSortBy,
    clearFilters,
  } = useGalleryStore();

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);

  const hasActiveFilters =
    filters.category !== "all" ||
    filters.stages.length > 0 ||
    filters.location !== "all" ||
    filters.gives.length > 0 ||
    filters.asks.length > 0 ||
    filters.searchQuery !== "";

  const handleStageToggle = (stage: ProjectStage) => {
    if (filters.stages.includes(stage)) {
      setStages(filters.stages.filter((s) => s !== stage));
    } else {
      setStages([...filters.stages, stage]);
    }
  };

  const handleGiveToggle = (give: string) => {
    if (filters.gives.includes(give)) {
      setGives(filters.gives.filter((g) => g !== give));
    } else {
      setGives([...filters.gives, give]);
    }
  };

  const handleAskToggle = (ask: string) => {
    if (filters.asks.includes(ask)) {
      setAsks(filters.asks.filter((a) => a !== ask));
    } else {
      setAsks([...filters.asks, ask]);
    }
  };

  const selectedCategoryLabel =
    CATEGORIES.find((c) => c.value === filters.category)?.label ||
    "All Categories";

  return (
    <div className="sticky top-16 z-40 border-b border-white/[0.06] bg-background/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-6 py-4">
        {/* Main Filter Row */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search projects..."
              value={filters.searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-lg border border-white/[0.08] bg-white/[0.02] pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Category Dropdown */}
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
              className="gap-2"
            >
              {selectedCategoryLabel}
              <ChevronDown className="h-4 w-4" />
            </Button>
            {categoryDropdownOpen && (
              <div className="absolute top-full left-0 mt-2 w-48 rounded-lg border border-white/[0.08] bg-background shadow-lg z-50">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    onClick={() => {
                      setCategory(cat.value);
                      setCategoryDropdownOpen(false);
                    }}
                    className={cn(
                      "w-full px-4 py-2 text-left text-sm hover:bg-white/[0.05] transition-colors",
                      filters.category === cat.value &&
                        "bg-primary/10 text-primary font-medium",
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Location Filter */}
          <div className="flex gap-2">
            <Badge
              variant={filters.location === "all" ? "default" : "outline"}
              className={cn(
                "cursor-pointer transition-colors",
                filters.location === "all"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-white/[0.05]",
              )}
              onClick={() => setLocation("all")}
            >
              All
            </Badge>
            <Badge
              variant={filters.location === "buffalo" ? "default" : "outline"}
              className={cn(
                "cursor-pointer transition-colors",
                filters.location === "buffalo"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-white/[0.05]",
              )}
              onClick={() => setLocation("buffalo")}
            >
              🦬 Buffalo
            </Badge>
            <Badge
              variant={filters.location === "remote" ? "default" : "outline"}
              className={cn(
                "cursor-pointer transition-colors",
                filters.location === "remote"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-white/[0.05]",
              )}
              onClick={() => setLocation("remote")}
            >
              Remote
            </Badge>
          </div>

          {/* Advanced Filters Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="gap-2"
          >
            <Filter className="h-4 w-4" />
            Advanced
          </Button>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
              Clear
            </Button>
          )}
        </div>

        {/* Advanced Filters */}
        {showAdvanced && (
          <div className="mt-4 space-y-4 border-t border-white/[0.06] pt-4">
            {/* Stage Filter */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Project Stage
              </label>
              <div className="flex flex-wrap gap-2">
                {STAGES.map((stage) => (
                  <Badge
                    key={stage.value}
                    variant={
                      filters.stages.includes(stage.value)
                        ? "default"
                        : "outline"
                    }
                    className={cn(
                      "cursor-pointer transition-colors",
                      filters.stages.includes(stage.value)
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-white/[0.05]",
                    )}
                    onClick={() => handleStageToggle(stage.value)}
                  >
                    {stage.label}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Gives Filter */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Offering (Gives)
              </label>
              <div className="flex flex-wrap gap-2">
                {COMMON_GIVES_ASKS.map((give) => (
                  <Badge
                    key={give}
                    variant={
                      filters.gives.includes(give) ? "default" : "outline"
                    }
                    className={cn(
                      "cursor-pointer transition-colors",
                      filters.gives.includes(give)
                        ? "bg-green-500 text-white"
                        : "hover:bg-white/[0.05]",
                    )}
                    onClick={() => handleGiveToggle(give)}
                  >
                    {give}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Asks Filter */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Looking For (Asks)
              </label>
              <div className="flex flex-wrap gap-2">
                {COMMON_GIVES_ASKS.map((ask) => (
                  <Badge
                    key={ask}
                    variant={filters.asks.includes(ask) ? "default" : "outline"}
                    className={cn(
                      "cursor-pointer transition-colors",
                      filters.asks.includes(ask)
                        ? "bg-blue-500 text-white"
                        : "hover:bg-white/[0.05]",
                    )}
                    onClick={() => handleAskToggle(ask)}
                  >
                    {ask}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Sort By */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Sort By
              </label>
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant={sortBy === "recent" ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    sortBy === "recent"
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-white/[0.05]",
                  )}
                  onClick={() => setSortBy("recent")}
                >
                  Recently Published
                </Badge>
                <Badge
                  variant={sortBy === "popular" ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    sortBy === "popular"
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-white/[0.05]",
                  )}
                  onClick={() => setSortBy("popular")}
                >
                  Most Popular
                </Badge>
                <Badge
                  variant={sortBy === "comments" ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    sortBy === "comments"
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-white/[0.05]",
                  )}
                  onClick={() => setSortBy("comments")}
                >
                  Most Comments
                </Badge>
                <Badge
                  variant={sortBy === "trending" ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    sortBy === "trending"
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-white/[0.05]",
                  )}
                  onClick={() => setSortBy("trending")}
                >
                  Trending
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Active Filter Pills */}
        {hasActiveFilters && (
          <div className="mt-3 flex flex-wrap gap-2">
            {filters.category !== "all" && (
              <Badge variant="secondary" className="gap-1">
                Category: {selectedCategoryLabel}
                <X
                  className="h-3 w-3 cursor-pointer"
                  onClick={() => setCategory("all")}
                />
              </Badge>
            )}
            {filters.stages.map((stage) => (
              <Badge key={stage} variant="secondary" className="gap-1">
                {STAGES.find((s) => s.value === stage)?.label}
                <X
                  className="h-3 w-3 cursor-pointer"
                  onClick={() => handleStageToggle(stage)}
                />
              </Badge>
            ))}
            {filters.gives.map((give) => (
              <Badge
                key={give}
                variant="secondary"
                className="gap-1 bg-green-500/20"
              >
                Gives: {give}
                <X
                  className="h-3 w-3 cursor-pointer"
                  onClick={() => handleGiveToggle(give)}
                />
              </Badge>
            ))}
            {filters.asks.map((ask) => (
              <Badge
                key={ask}
                variant="secondary"
                className="gap-1 bg-blue-500/20"
              >
                Asks: {ask}
                <X
                  className="h-3 w-3 cursor-pointer"
                  onClick={() => handleAskToggle(ask)}
                />
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
