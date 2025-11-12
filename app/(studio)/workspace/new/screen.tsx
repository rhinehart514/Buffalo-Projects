"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { AlertCircle, Loader2, X } from "@/icons";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { ProjectStage } from "@/types";

const STAGE_OPTIONS: { value: ProjectStage; label: string; helper: string }[] =
  [
    {
      value: "idea",
      label: "Idea",
      helper: "You're still validating the problem and solution fit.",
    },
    {
      value: "research",
      label: "Research",
      helper: "Collecting evidence and talking to potential users.",
    },
    {
      value: "planning",
      label: "Planning",
      helper: "Designing the business model and initial milestones.",
    },
    {
      value: "building",
      label: "Building",
      helper: "Actively prototyping or developing your solution.",
    },
    {
      value: "testing",
      label: "Testing",
      helper: "Running pilots, user tests, or soft launches.",
    },
    {
      value: "launching",
      label: "Launching",
      helper: "Preparing for launch and lining up distribution.",
    },
    {
      value: "scaling",
      label: "Scaling",
      helper: "Growing adoption and optimizing operations.",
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

export function StudioNewScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const clearWorkspaceError = useWorkspaceStore((state) => state.clearError);
  const workspaceError = useWorkspaceStore((state) => state.error);

  // Check if this is onboarding for a new user
  const isOnboarding = searchParams.get("onboarding") === "true";
  const [showWelcomeModal, setShowWelcomeModal] = useState(isOnboarding);

  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState<ProjectStage>("idea");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [isBuffaloAffiliated, setIsBuffaloAffiliated] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    clearWorkspaceError();
  }, [clearWorkspaceError]);

  const filteredSuggestions = useMemo(() => {
    const lowered = tagInput.trim().toLowerCase();
    const currentTagSet = new Set(tags.map((tag) => tag.toLowerCase()));

    return TAG_SUGGESTIONS.filter((suggestion) => {
      const suggestionLower = suggestion.toLowerCase();
      if (currentTagSet.has(suggestionLower)) {
        return false;
      }
      if (!lowered) {
        return true;
      }
      return suggestionLower.includes(lowered);
    }).slice(0, 6);
  }, [tagInput, tags]);

  const handleAddTag = (value: string) => {
    const next = value.trim();
    if (!next) {
      return;
    }

    setTags((prev) => {
      const exists = prev.some(
        (tag) => tag.toLowerCase() === next.toLowerCase(),
      );
      if (exists) {
        return prev;
      }
      return [...prev, next];
    });
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((tag) => tag !== tagToRemove));
  };

  const projectNameError =
    projectName.trim().length > 0 && projectName.trim().length < 3
      ? "Project name must be at least 3 characters."
      : null;

  const combinedError = formError || workspaceError;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = projectName.trim();

    if (trimmedName.length < 3) {
      setFormError("Project name needs at least 3 characters.");
      return;
    }

    setFormError(null);
    clearWorkspaceError();
    setIsSubmitting(true);

    try {
      const workspace = await createWorkspace({
        projectName: trimmedName,
        description: description.trim(),
        stage,
        tags,
        location: isBuffaloAffiliated ? "buffalo" : "remote",
      });

      router.push(`/project/${workspace.code}`);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to create project. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedStage = useMemo(
    () => STAGE_OPTIONS.find((option) => option.value === stage),
    [stage],
  );

  const disableSubmit = isSubmitting || projectName.trim().length < 3;

  return (
    <>
      {/* Welcome Modal for New Users */}
      <Dialog open={showWelcomeModal} onOpenChange={setShowWelcomeModal}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-bold leading-tight">
              Welcome to Buffalo Projects
            </DialogTitle>
            <DialogDescription className="text-center text-base leading-relaxed">
              Let&apos;s create your first project. You can develop your
              business idea over time, get feedback from mentors, and publish
              when ready.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-6">
            <div className="rounded-lg border border-border bg-muted/30 p-5">
              <h4 className="font-semibold text-foreground">Build in Public</h4>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Document your pivots and get real feedback from Buffalo mentors
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-5">
              <h4 className="font-semibold text-foreground">
                Auto-Save Everything
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Your work syncs automatically. Come back anytime, from any
                device
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-5">
              <h4 className="font-semibold text-foreground">
                Publish When Ready
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Share your project with the Buffalo community and beyond
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={() => setShowWelcomeModal(false)}
              className="w-full"
              size="lg"
            >
              Get started
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-16 text-center">
          <h1 className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
            Add your project
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Just a name and description to get started. You can publish it right
            away or use workspace tools to develop your idea over time.
          </p>
        </div>

        {combinedError ? (
          <div className="mx-auto mb-8 max-w-3xl">
            <Alert variant="destructive">
              <AlertCircle className="size-5" />
              <AlertTitle>We couldn&apos;t create your project</AlertTitle>
              <AlertDescription>{combinedError}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1fr_360px]"
          noValidate
        >
          {/* Main Form */}
          <div className="space-y-8">
            {/* Basic Info Card */}
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="border-b border-border px-8 py-5">
                <h2 className="text-xl font-bold text-foreground">
                  Project Basics
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Give your project a name and vision
                </p>
              </div>
              <div className="space-y-6 p-8">
                <div className="space-y-2">
                  <Label
                    htmlFor="project-name"
                    className="text-sm font-medium text-foreground"
                  >
                    Project name
                  </Label>
                  <Input
                    id="project-name"
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    placeholder="Buffalo Micro Mobility"
                    autoFocus
                    className="text-base"
                  />
                  {projectNameError ? (
                    <p className="flex items-center gap-1.5 text-sm text-destructive">
                      <AlertCircle className="size-3.5" />
                      {projectNameError}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Use something teammates and mentors will recognize.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="project-description"
                    className="text-sm font-medium text-foreground"
                  >
                    Description
                  </Label>
                  <Textarea
                    id="project-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="What problem are you tackling and how are you approaching it?"
                    rows={5}
                    className="resize-none text-base"
                  />
                  <p className="text-sm text-muted-foreground">
                    This seeds your business model canvas; keep it high-level
                    for now.
                  </p>
                </div>
              </div>
            </div>

            {/* Stage & Tags Card */}
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="border-b border-border px-8 py-5">
                <h2 className="text-xl font-bold text-foreground">
                  Stage & Categories
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Help us match you with the right mentors
                </p>
              </div>
              <div className="space-y-6 p-8">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">
                    Stage
                  </Label>
                  <Select
                    value={stage}
                    onValueChange={(value) => setStage(value as ProjectStage)}
                  >
                    <SelectTrigger aria-label="Project stage" className="h-12">
                      <SelectValue placeholder="Select your stage" />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGE_OPTIONS.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="py-3"
                        >
                          <div>
                            <div className="font-medium">{option.label}</div>
                            <div className="text-xs text-muted-foreground">
                              {option.helper}
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedStage ? (
                    <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                      {selectedStage.helper}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-3">
                  <Label
                    htmlFor="project-tags"
                    className="text-sm font-medium text-foreground"
                  >
                    Tags
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="project-tags"
                      value={tagInput}
                      onChange={(event) => setTagInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleAddTag(tagInput);
                        } else if (event.key === "Tab" && tagInput.trim()) {
                          handleAddTag(tagInput);
                        }
                      }}
                      placeholder="Type to add tags"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => handleAddTag(tagInput)}
                      disabled={!tagInput.trim()}
                      className="shrink-0"
                    >
                      Add
                    </Button>
                  </div>

                  {tags.length > 0 ? (
                    <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-muted/30 p-3">
                      {tags.map((tag) => (
                        <div
                          key={tag}
                          className="inline-flex items-center gap-1.5 rounded border border-border bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground"
                        >
                          {tag}
                          <button
                            type="button"
                            className="rounded-full p-0.5 hover:bg-background/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            onClick={() => handleRemoveTag(tag)}
                            aria-label={`Remove ${tag} tag`}
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Add tags so mentors and students can discover your
                      project.
                    </p>
                  )}

                  {filteredSuggestions.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Suggested tags
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {filteredSuggestions.map((suggestion) => (
                          <button
                            type="button"
                            key={suggestion}
                            className="rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
                            onClick={() => handleAddTag(suggestion)}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Location Card */}
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="border-b border-border px-8 py-5">
                <h2 className="text-xl font-bold text-foreground">Location</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Connect with local mentors in Buffalo
                </p>
              </div>
              <div className="p-8">
                <div className="flex items-start justify-between gap-6">
                  <div className="flex-1 space-y-1">
                    <div className="font-medium text-foreground">
                      Buffalo Affiliation
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Toggle on if your team lives, studies, or builds in
                      Western New York. We prioritize these projects for local
                      mentor pairing.
                    </p>
                  </div>
                  <Switch
                    checked={isBuffaloAffiliated}
                    onCheckedChange={setIsBuffaloAffiliated}
                    aria-label="Buffalo affiliation"
                    className="shrink-0"
                  />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-4">
              <Button
                type="submit"
                disabled={disableSubmit}
                size="lg"
                className="w-full"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Creating project…
                  </>
                ) : (
                  "Create project"
                )}
              </Button>
              <p className="mt-3 text-center text-sm text-muted-foreground">
                You can always edit these details later
              </p>
            </div>
          </div>

          {/* Sidebar - Preview & Guide */}
          <aside className="space-y-8">
            {/* Live Preview Card */}
            <div className="sticky top-6 overflow-hidden rounded-xl border border-border bg-card">
              <div className="border-b border-border px-6 py-4">
                <h3 className="font-semibold text-foreground">Preview</h3>
              </div>
              <div className="p-6">
                <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-5">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">
                      {projectName.trim() || (
                        <span className="text-muted-foreground">
                          Untitled project
                        </span>
                      )}
                    </h2>
                    {selectedStage && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {selectedStage.label}
                      </p>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {description.trim() || (
                      <span className="italic">
                        Add a description to see how it will appear...
                      </span>
                    )}
                  </p>

                  {(tags.length > 0 || isBuffaloAffiliated) && (
                    <div className="flex flex-wrap gap-1.5 border-t border-border pt-4">
                      {isBuffaloAffiliated && (
                        <Badge variant="secondary" className="text-xs">
                          Buffalo
                        </Badge>
                      )}
                      {tags.map((tag) => (
                        <Badge
                          key={`preview-${tag}`}
                          variant="secondary"
                          className="text-xs"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* What Happens Next */}
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-4 font-semibold text-foreground">
                What happens next
              </h3>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
                    1
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    We create your workspace with a business model canvas
                  </p>
                </div>
                <div className="flex gap-3">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
                    2
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Autosave kicks in as soon as you start editing
                  </p>
                </div>
                <div className="flex gap-3">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
                    3
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Publish when your canvas and evidence look solid
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </>
  );
}
