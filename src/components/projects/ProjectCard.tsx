"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  STAGE_COLORS,
} from "@/components/unified";
import { getStageConfig } from "@/constants/stages";
import {
  Calendar,
  MapPin,
  Eye,
  Heart,
  MessageCircle,
  Globe,
  Lightbulb,
  Target,
  MoreVertical,
  Pencil,
  Edit,
  Trash2,
} from "@/icons";
import { cn } from "@/lib/utils";
import { BUFFALO_BRAND } from "@/tokens/brand";
import type { Workspace } from "@/types";
import { getPublicProjectUrl, getProjectEditorUrl } from "@/utils/projectUrls";

/**
 * ProjectCard Component
 *
 * Unified, reusable project card used across the application.
 * Supports multiple display variants for different contexts.
 *
 * Features:
 * - Three size variants (compact, medium, full)
 * - Stage, location, and visibility badges
 * - Cover image support with fallback gradient
 * - Tags display with overflow indicator
 * - Stats display (views, appreciations, comments)
 * - Hover animations and effects
 * - Consistent navigation using project URL utilities
 * - Read-only display (no state mutations)
 */

export interface ProjectCardProps {
  /** Workspace data to display */
  workspace: Workspace;

  /** Display variant */
  variant?: "compact" | "medium" | "full";

  /** Context for URL generation */
  context?: "public" | "editor";

  /** Dashboard-specific action handlers */
  onEdit?: (workspace: Workspace) => void;
  onDelete?: (workspace: Workspace) => void;
  onViewPublic?: (workspace: Workspace) => void;

  /** Optional animation delay for staggered entrance */
  animationDelay?: number;

  /** Optional className for customization */
  className?: string;
}

export function ProjectCard({
  workspace,
  variant = "medium",
  context = "public",
  onEdit,
  onDelete,
  onViewPublic,
  animationDelay = 0,
  className,
}: ProjectCardProps) {
  const router = useRouter();

  // Determine the appropriate URL based on context
  const projectUrl =
    context === "public"
      ? getPublicProjectUrl(workspace)
      : getProjectEditorUrl(workspace);

  // Get stage configuration
  const stageConfig = workspace.stage ? getStageConfig(workspace.stage) : null;

  // Format dates
  const publishedDate = workspace.publishedAt
    ? new Date(workspace.publishedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const lastModified = workspace.lastModified
    ? new Date(workspace.lastModified).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  // Variant-specific styles
  const variantStyles = {
    compact: {
      container: "h-full",
      card: "p-4",
      header: "pb-2",
      title: "text-base",
      description: "text-xs line-clamp-2",
      badge: "text-[10px] py-0 h-4",
      iconSize: "h-2.5 w-2.5",
    },
    medium: {
      container: "h-full",
      card: "p-6",
      header: "pb-3",
      title: "text-lg",
      description: "text-sm line-clamp-3",
      badge: "text-xs px-2 py-1",
      iconSize: "h-3 w-3",
    },
    full: {
      container: "h-full",
      card: "p-8",
      header: "pb-4",
      title: "text-xl",
      description: "text-base line-clamp-4",
      badge: "text-sm px-3 py-1.5",
      iconSize: "h-4 w-4",
    },
  }[variant];

  return (
    <m.div
      className={cn(variantStyles.container, className)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: animationDelay, duration: 0.4 }}
    >
      <Link href={projectUrl} className="block h-full">
        <Card
          className={cn(
            "group h-full hover:border-primary/50 transition-all duration-300",
            "hover:shadow-lg hover:shadow-primary/10 hover:scale-[1.02]",
            variantStyles.card,
          )}
        >
          {/* Cover Image (if available) */}
          {workspace.assets?.coverImage && variant !== "compact" && (
            <div className="relative w-full h-48 -mt-8 -mx-8 mb-4 overflow-hidden rounded-t-xl">
              <img
                src={workspace.assets.coverImage}
                alt={workspace.projectName}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
            </div>
          )}

          <CardHeader className={cn(variantStyles.header, "space-y-2")}>
            {/* Badges Row */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Stage Badge */}
              {stageConfig && (
                <Badge
                  className={cn(
                    "border",
                    variantStyles.badge,
                    stageConfig.colors.className,
                  )}
                >
                  {variant === "full" && (
                    <stageConfig.icon
                      className={cn(variantStyles.iconSize, "mr-1")}
                    />
                  )}
                  {stageConfig.label}
                </Badge>
              )}

              {/* Location Badge */}
              {workspace.location === "buffalo" && (
                <Badge
                  className={cn(
                    "border",
                    variantStyles.badge,
                    STAGE_COLORS.idea.className,
                  )}
                >
                  <MapPin className={cn(variantStyles.iconSize, "mr-1")} />
                  Buffalo
                </Badge>
              )}

              {/* Project Type Badge (compact variant only) */}
              {variant === "compact" && (
                <>
                  {workspace.projectType === "showcase" && (
                    <Badge
                      variant="outline"
                      className={variantStyles.badge}
                      style={{
                        color: BUFFALO_BRAND.status.info,
                        borderColor: `${BUFFALO_BRAND.status.info}40`,
                        backgroundColor: `${BUFFALO_BRAND.status.info}15`,
                      }}
                    >
                      <Lightbulb
                        className={cn(variantStyles.iconSize, "mr-0.5")}
                      />
                      Showcase
                    </Badge>
                  )}
                  {workspace.projectType === "workspace" && (
                    <Badge
                      variant="outline"
                      className={variantStyles.badge}
                      style={{
                        color: BUFFALO_BRAND.blue.primary,
                        borderColor: `${BUFFALO_BRAND.blue.primary}40`,
                        backgroundColor: `${BUFFALO_BRAND.blue.primary}15`,
                      }}
                    >
                      <Target
                        className={cn(variantStyles.iconSize, "mr-0.5")}
                      />
                      Workspace
                    </Badge>
                  )}
                </>
              )}

              {/* Visibility Badge (compact variant only) */}
              {variant === "compact" && (
                <>
                  {workspace.isPublic ? (
                    <Badge
                      variant="outline"
                      className={variantStyles.badge}
                      style={{
                        color: BUFFALO_BRAND.status.success,
                        borderColor: `${BUFFALO_BRAND.status.success}40`,
                        backgroundColor: `${BUFFALO_BRAND.status.success}15`,
                      }}
                    >
                      <Globe className={cn(variantStyles.iconSize, "mr-0.5")} />
                      Public
                    </Badge>
                  ) : (
                    <Badge variant="outline" className={variantStyles.badge}>
                      Private
                    </Badge>
                  )}
                </>
              )}

              {/* 26 under 26 Badge */}
              {workspace.isForTwentySix && (
                <Badge
                  variant="outline"
                  className={cn(variantStyles.badge, "font-semibold")}
                  style={{
                    color: BUFFALO_BRAND.status.warning,
                    borderColor: `${BUFFALO_BRAND.status.warning}60`,
                    backgroundColor: `${BUFFALO_BRAND.status.warning}20`,
                  }}
                >
                  ✨ &apos;26
                </Badge>
              )}

              {/* Actions Menu */}
              {(onEdit || onDelete || onViewPublic) &&
                variant === "compact" && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        className="ml-auto p-1 hover:bg-muted rounded transition-colors opacity-60 group-hover:opacity-100"
                        aria-label="Project actions"
                      >
                        <MoreVertical className={variantStyles.iconSize} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {onEdit && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onEdit(workspace);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-2" />
                          Quick edit
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          router.push(getProjectEditorUrl(workspace));
                        }}
                      >
                        <Edit className="h-3.5 w-3.5 mr-2" />
                        Edit Project
                      </DropdownMenuItem>
                      {onViewPublic && workspace.isPublic && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onViewPublic(workspace);
                          }}
                        >
                          <Globe className="h-3.5 w-3.5 mr-2" />
                          View public page
                        </DropdownMenuItem>
                      )}
                      {onDelete && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onDelete(workspace);
                          }}
                          className="text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-2" />
                          Delete project
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
            </div>

            {/* Project Title */}
            <CardTitle
              className={cn(
                "group-hover:text-primary transition-colors",
                "line-clamp-2",
                variantStyles.title,
              )}
            >
              {workspace.projectName || "Untitled Project"}
            </CardTitle>

            {/* Project Description */}
            {(workspace.oneLiner || workspace.description) && (
              <CardDescription className={variantStyles.description}>
                {workspace.oneLiner ||
                  workspace.description ||
                  "Building something new..."}
              </CardDescription>
            )}
          </CardHeader>

          {/* Card Content */}
          {variant !== "compact" && (
            <CardContent className="space-y-3">
              {/* Tags */}
              {workspace.tags && workspace.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {workspace.tags
                    .slice(0, variant === "full" ? 5 : 3)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="text-xs px-2 py-1 rounded bg-neutral-800 text-neutral-400"
                      >
                        {tag}
                      </span>
                    ))}
                  {workspace.tags.length > (variant === "full" ? 5 : 3) && (
                    <span className="text-xs px-2 py-1 rounded bg-neutral-800 text-neutral-400">
                      +{workspace.tags.length - (variant === "full" ? 5 : 3)}
                    </span>
                  )}
                </div>
              )}

              {/* Stats Row */}
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                {/* Views */}
                {workspace.views !== undefined && workspace.views > 0 && (
                  <div className="flex items-center gap-1">
                    <Eye className={variantStyles.iconSize} />
                    <span>{workspace.views}</span>
                  </div>
                )}

                {/* Appreciations */}
                {workspace.appreciations !== undefined &&
                  workspace.appreciations > 0 && (
                    <div className="flex items-center gap-1">
                      <Heart className={variantStyles.iconSize} />
                      <span>{workspace.appreciations}</span>
                    </div>
                  )}

                {/* Comments */}
                {workspace.commentCount !== undefined &&
                  workspace.commentCount > 0 && (
                    <div className="flex items-center gap-1">
                      <MessageCircle className={variantStyles.iconSize} />
                      <span>{workspace.commentCount}</span>
                    </div>
                  )}

                {/* Published/Modified Date */}
                {(publishedDate || lastModified) && (
                  <div className="flex items-center gap-1 ml-auto">
                    <Calendar className={variantStyles.iconSize} />
                    <span>{publishedDate || lastModified}</span>
                  </div>
                )}
              </div>
            </CardContent>
          )}
        </Card>
      </Link>
    </m.div>
  );
}
