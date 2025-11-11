"use client";

import { ExternalLink, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui-next";
import { Input } from "@/components/ui-next";
import { Textarea } from "@/components/ui-next";
import type { ProjectStage } from "@/types";

interface QuickAddProjectProps {
  onProjectCreated?: (code: string) => void;
  autoPublish?: boolean;
}

/**
 * QuickAddProject Component
 *
 * Ultra-simplified project creation flow for users who just want
 * to add their project to Buffalo's directory without using workspace tools.
 *
 * Only collects:
 * - Project name
 * - Description
 * - Stage (optional)
 * - External link (optional)
 *
 * Optionally auto-publishes the project immediately.
 *
 * Usage:
 * - Standalone page for fast onboarding
 * - Modal/sheet for quick adds from profile
 * - Alternative to full workspace creation flow
 */
export function QuickAddProject({
  onProjectCreated,
  autoPublish = false,
}: QuickAddProjectProps) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  // Form state
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState<ProjectStage>("building");
  const [externalLink, setExternalLink] = useState("");

  const canSubmit =
    projectName.trim().length >= 3 && description.trim().length >= 20;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!canSubmit) {
      toast.error("Please fill in the required fields");
      return;
    }

    setCreating(true);

    try {
      // Import workspace store dynamically to avoid SSR issues
      const { useWorkspaceStore } = await import("@/stores/workspaceStore");
      const createWorkspace = useWorkspaceStore.getState().createWorkspace;
      const publishWorkspace = useWorkspaceStore.getState().publishWorkspace;

      // Create workspace with minimal data
      const workspace = await createWorkspace({
        projectName: projectName.trim(),
        description: description.trim(),
        stage,
        tags: [],
        location: "remote", // Default to remote for quick adds
      });

      // Set external link if provided
      if (externalLink.trim()) {
        const updateWorkspace = useWorkspaceStore.getState().updateWorkspace;
        const saveWorkspace = useWorkspaceStore.getState().saveWorkspace;
        updateWorkspace({ publicLink: externalLink.trim() });
        await saveWorkspace();
      }

      // Auto-publish if requested
      if (autoPublish) {
        await publishWorkspace(workspace.code);
        toast.success(
          "🎉 Project published! It's now live in Buffalo's directory.",
        );
        onProjectCreated?.(workspace.code);
        router.push("/projects");
      } else {
        toast.success("Project created! You can publish it from your profile.");
        onProjectCreated?.(workspace.code);
        router.push(`/project/${workspace.code}`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create project";
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      className="space-y-6"
    >
      {/* Project Name */}
      <div className="space-y-2">
        <Label
          htmlFor="project-name"
          className="text-sm font-medium text-foreground"
        >
          Project Name <span className="text-red-400">*</span>
        </Label>
        <Input
          id="project-name"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          placeholder="My Awesome Project"
          className="text-base"
          autoFocus
          required
          minLength={3}
        />
        <p className="text-xs text-muted-foreground">At least 3 characters</p>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label
          htmlFor="description"
          className="text-sm font-medium text-foreground"
        >
          Description <span className="text-red-400">*</span>
        </Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tell people what your project is about..."
          rows={4}
          className="resize-none text-base"
          required
          minLength={20}
        />
        <p className="text-xs text-muted-foreground">
          {description.length}/20 characters minimum
        </p>
      </div>

      {/* Stage (Optional) */}
      <div className="space-y-2">
        <Label htmlFor="stage" className="text-sm font-medium text-foreground">
          Current Stage{" "}
          <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Select
          value={stage}
          onValueChange={(v) => setStage(v as ProjectStage)}
        >
          <SelectTrigger id="stage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="idea">Idea - Just getting started</SelectItem>
            <SelectItem value="research">
              Research - Validating assumptions
            </SelectItem>
            <SelectItem value="planning">Planning - Defining scope</SelectItem>
            <SelectItem value="building">
              Building - Active development
            </SelectItem>
            <SelectItem value="testing">
              Testing - Getting user feedback
            </SelectItem>
            <SelectItem value="launching">Launching - Going live</SelectItem>
            <SelectItem value="scaling">
              Scaling - Growing the business
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* External Link (Optional) */}
      <div className="space-y-2">
        <Label
          htmlFor="external-link"
          className="text-sm font-medium text-foreground"
        >
          Website or Demo{" "}
          <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="external-link"
          type="url"
          value={externalLink}
          onChange={(e) => setExternalLink(e.target.value)}
          placeholder="https://example.com"
          className="text-base"
        />
        <p className="text-xs text-muted-foreground">
          Link to your live project, demo, or GitHub repo
        </p>
      </div>

      {/* Submit Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="submit"
          disabled={!canSubmit || creating}
          className="flex flex-1 items-center gap-2 rounded-full"
          size="lg"
        >
          {creating ? (
            <>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span className="whitespace-nowrap">Creating...</span>
            </>
          ) : autoPublish ? (
            <>
              <Plus className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Publish to Directory</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Create Project</span>
            </>
          )}
        </Button>

        {externalLink && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              window.open(externalLink, "_blank", "noopener,noreferrer")
            }
            size="lg"
            className="flex items-center gap-2 rounded-full"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">Preview</span>
          </Button>
        )}
      </div>

      {/* Helper Text */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs text-muted-foreground leading-relaxed">
          {autoPublish ? (
            <>
              Your project will be immediately visible in Buffalo&apos;s project
              directory. You can add more details later from your profile.
            </>
          ) : (
            <>
              You can publish your project later from your profile. It will stay
              private until you&apos;re ready to share it.
            </>
          )}
        </p>
      </div>
    </form>
  );
}
