"use client";

import { useRouter } from "next/navigation";
import type { FormEvent, KeyboardEvent } from "react";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui-next";
import { Badge, Button, Input } from "@/components/unified";
import { AlertCircle, Loader2, Plus, X } from "@/icons";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { ProjectStage } from "@/types";

const STAGE_OPTIONS: { value: ProjectStage; label: string; helper: string }[] =
  [
    {
      value: "idea",
      label: "Idea",
      helper: "Just getting started with the concept.",
    },
    {
      value: "building",
      label: "Building",
      helper: "Actively developing the project.",
    },
    {
      value: "testing",
      label: "Testing",
      helper: "Getting user feedback and iterating.",
    },
    {
      value: "launching",
      label: "Launching",
      helper: "Going live or preparing for launch.",
    },
    {
      value: "scaling",
      label: "Scaling",
      helper: "Growing the user base and expanding.",
    },
  ];

const TAG_SUGGESTIONS = [
  "AI",
  "SaaS",
  "Climate",
  "Manufacturing",
  "Healthcare",
  "Education",
  "Consumer",
  "Marketplace",
  "Hardware",
  "Biotech",
  "Fintech",
  "E-commerce",
];

export function ShowcaseNewScreen() {
  const router = useRouter();
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const clearWorkspaceError = useWorkspaceStore((state) => state.clearError);
  const workspaceError = useWorkspaceStore((state) => state.error);

  const [projectName, setProjectName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState<ProjectStage>("building");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [isBuffaloAffiliated, setIsBuffaloAffiliated] = useState(true);
  const [location, setLocation] = useState<"buffalo" | "remote">("buffalo");
  const [externalLink, setExternalLink] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleAddTag = () => {
    const trimmedTag = tagInput.trim();
    if (trimmedTag && !tags.includes(trimmedTag) && tags.length < 10) {
      setTags([...tags, trimmedTag]);
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove));
  };

  const handleTagKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!projectName.trim()) {
      return;
    }

    setIsCreating(true);
    clearWorkspaceError();

    try {
      // Create a showcase-type workspace with minimal BMC data
      const newWorkspace = await createWorkspace({
        projectName: projectName.trim(),
        description: description.trim() || oneLiner.trim(),
        stage,
        tags,
        projectType: "showcase",
        buffaloAffiliated: isBuffaloAffiliated,
        location,
        oneLiner: oneLiner.trim(),
        publicLink: externalLink.trim() || undefined,
      });

      if (newWorkspace?.code) {
        // Route to unified editor (which will render showcase editor for showcase projects)
        router.push(`/edit/${newWorkspace.code}`);
      }
    } catch (error) {
      console.error("Error creating showcase:", error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      <div className="mx-auto max-w-4xl px-4 py-12">
        {/* Header with visual flair */}
        <div className="mb-12 text-center">
          <button
            type="button"
            className="group relative inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-6 transition-all hover:bg-primary/20 hover:scale-105 border-2 border-dashed border-primary/30 hover:border-primary/50"
            title="Upload project logo"
          >
            <Plus className="w-10 h-10 text-primary group-hover:scale-110 transition-transform" />
            <span className="absolute -bottom-6 text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
              Add logo
            </span>
          </button>
          <h1 className="font-display text-5xl font-bold tracking-tight text-foreground mb-4 bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
            Showcase Your Project
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Create a beautiful profile for your project. Start private, publish
            when ready.
          </p>
        </div>

        {/* Error Alert */}
        {workspaceError && (
          <Alert variant="destructive" className="mb-8">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{workspaceError}</AlertDescription>
          </Alert>
        )}

        {/* Main Form Card */}
        <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="p-8 space-y-10"
          >
            {/* Section: Basic Info */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-1">
                  Project Basics
                </h2>
                <p className="text-sm text-muted-foreground">
                  The essential details about your project
                </p>
              </div>

              {/* Project Name */}
              <div className="space-y-2">
                <Label htmlFor="projectName" className="text-base font-medium">
                  Project Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="projectName"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g., Buffalo Food Bank App"
                  required
                  maxLength={100}
                  className="text-base h-12"
                />
              </div>

              {/* One-liner */}
              <div className="space-y-2">
                <Label htmlFor="oneLiner" className="text-base font-medium">
                  One-line Pitch
                </Label>
                <Input
                  id="oneLiner"
                  value={oneLiner}
                  onChange={(e) => setOneLiner(e.target.value)}
                  placeholder="A quick tagline that describes what you're building..."
                  maxLength={120}
                  className="text-base h-12"
                />
                <p className="text-xs text-muted-foreground">
                  ✨ This will appear on your gallery card
                </p>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description" className="text-base font-medium">
                  Description
                </Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell us more about your project, what problem it solves, and who it helps..."
                  rows={5}
                  maxLength={1000}
                  className="text-base resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  {description.length}/1000 characters
                </p>
              </div>
            </div>

            {/* Section: Project Details */}
            <div className="space-y-6 pb-6 border-b">
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-1">
                  Project Details
                </h2>
                <p className="text-sm text-muted-foreground">
                  Help others discover and connect with your work
                </p>
              </div>

              {/* Stage */}
              <div className="space-y-2">
                <Label htmlFor="stage" className="text-base font-medium">
                  Project Stage
                </Label>
                <Select
                  value={stage}
                  onValueChange={(value) => setStage(value as ProjectStage)}
                >
                  <SelectTrigger id="stage" className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex flex-col py-1">
                          <span className="font-medium">{option.label}</span>
                          <span className="text-xs text-muted-foreground">
                            {option.helper}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Tags */}
              <div className="space-y-3">
                <Label htmlFor="tags" className="text-base font-medium">
                  Tags
                </Label>
                <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-lg border bg-muted/20">
                  {tags.length === 0 ? (
                    <span className="text-sm text-muted-foreground">
                      No tags yet - add some to help others find your project
                    </span>
                  ) : (
                    tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="pl-3 pr-2 h-8 text-sm"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-2 hover:text-destructive transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </Badge>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    id="tags"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    placeholder="Add a tag..."
                    maxLength={20}
                    className="h-11"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddTag}
                    disabled={!tagInput.trim() || tags.length >= 10}
                    className="h-11"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add
                  </Button>
                </div>
                {TAG_SUGGESTIONS.filter((s) => !tags.includes(s)).slice(0, 8)
                  .length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Suggestions:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {TAG_SUGGESTIONS.filter((s) => !tags.includes(s))
                        .slice(0, 8)
                        .map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => {
                              if (tags.length < 10) {
                                setTags([...tags, suggestion]);
                              }
                            }}
                            className="text-sm px-3 py-1.5 rounded-md bg-muted hover:bg-muted/70 text-foreground transition-colors border border-border/50"
                          >
                            + {suggestion}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {/* External Link */}
              <div className="space-y-2">
                <Label htmlFor="externalLink" className="text-base font-medium">
                  Website or GitHub Link
                </Label>
                <Input
                  id="externalLink"
                  type="url"
                  value={externalLink}
                  onChange={(e) => setExternalLink(e.target.value)}
                  placeholder="https://github.com/username/project or https://myproject.com"
                  className="h-12 text-base"
                />
                <p className="text-xs text-muted-foreground">
                  🔗 Link to your live project, GitHub repo, or product page
                </p>
              </div>
            </div>

            {/* Section: Location & Community */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-1">
                  Location & Community
                </h2>
                <p className="text-sm text-muted-foreground">
                  Connect with the Buffalo entrepreneurship ecosystem
                </p>
              </div>

              {/* Location */}
              <div className="space-y-2">
                <Label htmlFor="location" className="text-base font-medium">
                  Location
                </Label>
                <Select
                  value={location}
                  onValueChange={(value) =>
                    setLocation(value as "buffalo" | "remote")
                  }
                >
                  <SelectTrigger id="location" className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="buffalo">
                      <div className="flex items-center gap-2">
                        <span>📍</span>
                        <span>Buffalo-based</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="remote">
                      <div className="flex items-center gap-2">
                        <span>🌐</span>
                        <span>Remote</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Buffalo Affiliated */}
              <div className="flex items-center justify-between rounded-xl border-2 p-5 bg-gradient-to-r from-muted/30 to-muted/10">
                <div className="space-y-1 flex-1 pr-4">
                  <Label
                    htmlFor="buffalo-affiliated"
                    className="text-base font-medium cursor-pointer"
                  >
                    Buffalo-affiliated Project
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Affiliated with UB, local schools, or Buffalo organizations
                  </p>
                </div>
                <Switch
                  id="buffalo-affiliated"
                  checked={isBuffaloAffiliated}
                  onCheckedChange={setIsBuffaloAffiliated}
                  className="shrink-0"
                />
              </div>
            </div>

            {/* Submit Buttons - Enhanced */}
            <div className="flex gap-4 pt-8 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isCreating}
                size="lg"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!projectName.trim() || isCreating}
                size="lg"
                className="flex-1 bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-5 w-5" />
                    Create Showcase
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>

        {/* Helper Text */}
        <p className="text-center text-sm text-muted-foreground mt-8">
          Your project will be <strong>private</strong> until you choose to
          publish it to the gallery
        </p>
      </div>
    </div>
  );
}
