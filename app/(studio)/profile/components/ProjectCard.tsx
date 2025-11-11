"use client";
/* eslint-disable no-undef */

import {
  Archive,
  Calendar,
  Edit,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Github,
  Globe,
  Lightbulb,
  MoreVertical,
  Pencil,
  Star,
  Target,
} from "@/icons";
import { useRouter } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  STAGE_COLORS,
} from "@/components/unified";
import { BUFFALO_BRAND } from "@/tokens/brand";
import type { Workspace } from "@/types";

interface ProjectCardProps {
  workspace: Workspace;
  onEdit?: (workspace: Workspace) => void;
  onDelete?: (workspace: Workspace) => void;
  onViewPublic?: (workspace: Workspace) => void;
  isForTwentySix?: boolean; // New: Indicates if published for '26
}

export function ProjectCard({
  workspace,
  onEdit,
  onDelete,
  onViewPublic,
  isForTwentySix = false,
}: ProjectCardProps) {
  const router = useRouter();
  const hasGitHub = Boolean(
    workspace.embeds?.github?.repoUrl || workspace.githubStats,
  );
  const hasLiveSite = Boolean(
    workspace.embeds?.website || workspace.embeds?.demo,
  );
  const isPublic = workspace.isPublic;
  const isArchived = workspace.stage === "launching" && workspace.githubStats;

  const lastModified = workspace.lastModified
    ? new Date(workspace.lastModified).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  // Get stage color from design tokens
  const stageColor = workspace.stage
    ? STAGE_COLORS[workspace.stage]
    : STAGE_COLORS.idea;

  // Navigate to appropriate page based on project type
  const handleCardClick = () => {
    const projectUrl =
      workspace.projectType === "showcase"
        ? `/showcase/${workspace.code}`
        : `/project/${workspace.code}`;
    router.push(projectUrl);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCardClick();
    }
  };

  return (
    <div
      className="h-full cursor-pointer"
      tabIndex={0}
      role="button"
      aria-label={`View project: ${workspace.projectName}`}
      onKeyDown={handleKeyDown}
      onClick={handleCardClick}
    >
      <Card className="group h-full hover:shadow-md hover:scale-[1.005] transition-all duration-200 hover:border-primary/40 relative">
        <CardHeader className="pb-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <CardTitle className="text-base font-semibold truncate group-hover:text-primary transition-colors duration-200">
                  {workspace.projectName}
                </CardTitle>
                {isArchived && (
                  <Archive className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                )}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <code className="text-[10px] text-muted-foreground font-mono">
                  {workspace.code}
                </code>

                {/* Project Type Badge - Compact */}
                {workspace.projectType === "showcase" && (
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 h-4"
                    style={{
                      color: BUFFALO_BRAND.status.info,
                      borderColor: `${BUFFALO_BRAND.status.info}40`,
                      backgroundColor: `${BUFFALO_BRAND.status.info}15`,
                    }}
                  >
                    <Lightbulb className="h-2.5 w-2.5 mr-0.5" />
                    Showcase
                  </Badge>
                )}
                {workspace.projectType === "workspace" && (
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 h-4"
                    style={{
                      color: BUFFALO_BRAND.blue.primary,
                      borderColor: `${BUFFALO_BRAND.blue.primary}40`,
                      backgroundColor: `${BUFFALO_BRAND.blue.primary}15`,
                    }}
                  >
                    <Target className="h-2.5 w-2.5 mr-0.5" />
                    Workspace
                  </Badge>
                )}

                {/* Stage Badge - Compact */}
                {workspace.stage && (
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 h-4"
                    style={{
                      color: stageColor,
                      borderColor: `${stageColor}40`,
                      backgroundColor: `${stageColor}15`,
                    }}
                  >
                    {workspace.stage}
                  </Badge>
                )}

                {/* 26 under 26 Badge - Compact */}
                {isForTwentySix && (
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 h-4 font-semibold"
                    style={{
                      color: BUFFALO_BRAND.status.warning,
                      borderColor: `${BUFFALO_BRAND.status.warning}60`,
                      backgroundColor: `${BUFFALO_BRAND.status.warning}20`,
                    }}
                  >
                    ✨ &apos;26
                  </Badge>
                )}

                {/* Visibility Badge - Compact */}
                {isPublic ? (
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 h-4"
                    style={{
                      color: BUFFALO_BRAND.status.success,
                      borderColor: `${BUFFALO_BRAND.status.success}40`,
                      backgroundColor: `${BUFFALO_BRAND.status.success}15`,
                    }}
                  >
                    <Globe className="h-2.5 w-2.5 mr-0.5" />
                    Public
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] py-0 h-4">
                    Private
                  </Badge>
                )}
              </div>
            </div>

            {/* Actions Menu - Compact */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 opacity-60 group-hover:opacity-100 transition-opacity duration-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {onEdit && (
                  <DropdownMenuItem
                    onClick={(e) => {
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
                    e.stopPropagation();
                    const editUrl =
                      workspace.projectType === "showcase"
                        ? `/showcase/${workspace.code}`
                        : `/project/${workspace.code}`;
                    router.push(editUrl);
                  }}
                >
                  <Edit className="h-3.5 w-3.5 mr-2" />
                  Edit{" "}
                  {workspace.projectType === "showcase"
                    ? "Showcase"
                    : "Workspace"}
                </DropdownMenuItem>
                {onViewPublic && isPublic && (
                  <DropdownMenuItem
                    onClick={(e) => {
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
                      e.stopPropagation();
                      onDelete(workspace);
                    }}
                    className="text-destructive"
                  >
                    Delete project
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {workspace.oneLiner && (
            <CardDescription className="line-clamp-2 text-xs">
              {workspace.oneLiner}
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-2 p-4 pt-0">
          {/* Links - Compact */}
          {(hasGitHub || hasLiveSite) && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {hasGitHub && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-6 text-[10px] gap-1 px-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(workspace.embeds?.github?.repoUrl, "_blank");
                  }}
                >
                  <Github className="h-2.5 w-2.5" />
                  GitHub
                  {workspace.githubStats && workspace.githubStats.stars > 0 && (
                    <span className="flex items-center gap-0.5 text-muted-foreground">
                      <Star className="h-2.5 w-2.5 fill-current" />
                      {workspace.githubStats.stars}
                    </span>
                  )}
                </Button>
              )}
              {hasLiveSite && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-6 text-[10px] gap-1 px-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(
                      workspace.embeds?.website || workspace.embeds?.demo,
                      "_blank",
                    );
                  }}
                >
                  <ExternalLink className="h-2.5 w-2.5" />
                  Live
                </Button>
              )}
            </div>
          )}

          {/* Tech Stack - Compact */}
          {workspace.githubStats?.language && (
            <div className="flex items-center gap-1">
              <Badge variant="secondary" className="text-[10px] py-0 h-4">
                {workspace.githubStats.language}
              </Badge>
              {workspace.githubStats.topics?.slice(0, 2).map((topic) => (
                <Badge
                  key={topic}
                  variant="secondary"
                  className="text-[10px] py-0 h-4"
                >
                  {topic}
                </Badge>
              ))}
            </div>
          )}

          {/* Stats - Compact */}
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
            {workspace.versions && workspace.versions.length > 0 && (
              <span className="flex items-center gap-0.5">
                <GitBranch className="h-2.5 w-2.5" />
                {workspace.versions.length}
              </span>
            )}
            {workspace.pivots && workspace.pivots.length > 0 && (
              <span className="flex items-center gap-0.5">
                <FileText className="h-2.5 w-2.5" />
                {workspace.pivots.length}
              </span>
            )}
            {workspace.views && workspace.views > 0 && (
              <span className="flex items-center gap-0.5">
                <Eye className="h-2.5 w-2.5" />
                {workspace.views}
              </span>
            )}
          </div>

          {/* Last Modified - Compact */}
          {lastModified && (
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground pt-1.5 border-t">
              <Calendar className="h-2.5 w-2.5" />
              {lastModified}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
