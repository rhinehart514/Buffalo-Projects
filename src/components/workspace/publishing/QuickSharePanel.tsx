/**
 * Quick Share Panel
 *
 * Minimal publish interface for fast sharing (~30 seconds).
 * Shows only essential fields: name, description, category, stage.
 * Includes live ProjectCard preview to motivate completion.
 */

"use client";

import { m } from "framer-motion";
import { useState } from "react";
import { toast } from "sonner";

import { ProjectCard } from "@/components/projects/ProjectCard";
import {
  Button,
  Input,
  Label,
  Textarea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/unified";
import { STAGE_PROGRESSION, type StageConfig } from "@/constants/stages";
import { ArrowRight, Eye, Rocket, Loader2 } from "@/icons";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace, ProjectStage, ProjectCategory } from "@/types";

const CATEGORY_OPTIONS: Array<{ value: ProjectCategory; label: string }> = [
  { value: "startup", label: "Startup" },
  { value: "design", label: "Design" },
  { value: "research", label: "Research" },
  { value: "indie", label: "Indie" },
  { value: "open-source", label: "Open Source" },
  { value: "creative", label: "Creative" },
  { value: "other", label: "Other" },
];

interface QuickSharePanelProps {
  workspace: Workspace;
  onSwitchToFull: () => void;
  onPublished?: () => void;
}

export function QuickSharePanel({
  workspace,
  onSwitchToFull,
  onPublished,
}: QuickSharePanelProps) {
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const saveWorkspace = useWorkspaceStore((state) => state.saveWorkspace);
  const publishWorkspace = useWorkspaceStore((state) => state.publishWorkspace);

  const [publishing, setPublishing] = useState(false);

  // Essential fields only
  const [projectName, setProjectName] = useState(
    workspace.projectName || "Untitled",
  );
  const [description, setDescription] = useState(
    workspace.projectDescription || "",
  );
  const [category, setCategory] = useState<ProjectCategory>(
    workspace.category || "other",
  );
  const [stage, setStage] = useState<ProjectStage>(workspace.stage || "idea");

  // Validation
  const isNameValid = projectName.trim().length >= 3;
  const isDescriptionValid = description.trim().length >= 20;
  const canPublish = isNameValid && isDescriptionValid;

  // Create preview workspace for ProjectCard
  const previewWorkspace: Workspace = {
    ...workspace,
    projectName: projectName.trim() || "Untitled Project",
    projectDescription: description.trim(),
    category,
    stage,
    isPublic: true,
  };

  const handlePublish = async () => {
    if (!canPublish) {
      toast.error("Please fill in the required fields");
      return;
    }

    setPublishing(true);
    try {
      // Generate slug from project name
      const slug =
        projectName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || `project-${workspace.code}`;

      // Update workspace with essential fields
      updateWorkspace({
        projectName: projectName.trim(),
        projectDescription: description.trim(),
        category,
        stage,
        isPublic: true,
        slug,
        publishTrack: "quick",
      });

      // Save to Firestore
      await saveWorkspace();

      // Publish to make visible in gallery
      await publishWorkspace(workspace.code);

      toast.success("Project published!", {
        description: "Your project is now visible in the community gallery",
        action: {
          label: "View in Gallery",
          onClick: () => {
            window.location.href = `/p/${slug}`;
          },
        },
      });

      onPublished?.();
    } catch (error) {
      console.error("Failed to publish:", error);
      toast.error("Failed to publish", {
        description: "Please try again",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl p-6">
      <m.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="space-y-8"
      >
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Rocket className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl text-foreground">
              Quick Share
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Get discovered with just the essentials
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Form Section */}
          <div className="space-y-6">
            {/* Project Name */}
            <div className="space-y-2">
              <Label htmlFor="projectName" className="text-foreground">
                Project Name <span className="text-red-400">*</span>
              </Label>
              <Input
                id="projectName"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="My Awesome Project"
                className={
                  !isNameValid && projectName ? "border-red-400/50" : ""
                }
              />
              {!isNameValid && projectName && (
                <p className="text-xs text-red-400">
                  Name must be at least 3 characters
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-foreground">
                Description <span className="text-red-400">*</span>
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does your project do? Who is it for?"
                rows={4}
                className={
                  !isDescriptionValid && description ? "border-red-400/50" : ""
                }
              />
              <div className="flex justify-between text-xs">
                {!isDescriptionValid && description ? (
                  <p className="text-red-400">
                    Description must be at least 20 characters
                  </p>
                ) : (
                  <span />
                )}
                <span className="text-muted-foreground">
                  {description.length}/20 min
                </span>
              </div>
            </div>

            {/* Category & Stage Row */}
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Category */}
              <div className="space-y-2">
                <Label htmlFor="category" className="text-foreground">
                  Category
                </Label>
                <Select
                  value={category}
                  onValueChange={(value) =>
                    setCategory(value as ProjectCategory)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Stage */}
              <div className="space-y-2">
                <Label htmlFor="stage" className="text-foreground">
                  Stage
                </Label>
                <Select
                  value={stage}
                  onValueChange={(value) => setStage(value as ProjectStage)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGE_PROGRESSION.map((stageConfig: StageConfig) => (
                      <SelectItem
                        key={stageConfig.value}
                        value={stageConfig.value}
                      >
                        <span className="flex items-center gap-2">
                          <span>{stageConfig.label}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-4">
              <Button
                onClick={() => {
                  void handlePublish();
                }}
                disabled={!canPublish || publishing}
                className="w-full gap-2"
                size="lg"
              >
                {publishing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Rocket className="h-4 w-4" />
                    Publish Now
                  </>
                )}
              </Button>

              <button
                onClick={onSwitchToFull}
                className="w-full flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                Switch to Full Showcase
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Live Preview Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Eye className="h-4 w-4" />
              <span>Live Preview</span>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <ProjectCard
                workspace={previewWorkspace}
                variant="medium"
                context="public"
              />
            </div>

            <p className="text-xs text-muted-foreground text-center">
              This is how your project will appear in the gallery
            </p>
          </div>
        </div>

        {/* Upgrade hint */}
        <div className="text-center pt-4 border-t border-white/10">
          <p className="text-xs text-muted-foreground">
            Want to add media, links, and team credits?{" "}
            <button
              onClick={onSwitchToFull}
              className="text-primary hover:underline"
            >
              Switch to Full Showcase
            </button>
          </p>
        </div>
      </m.div>
    </div>
  );
}

export default QuickSharePanel;
