"use client";

import { AlertCircle, Loader2, Plus, Tag as TagIcon, X } from "lucide-react";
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
import { Input } from "@/components/unified";
import { Button } from "@/components/unified";
import { Badge } from "@/components/unified";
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
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              Welcome to Buffalo Projects! 🦬
            </DialogTitle>
            <DialogDescription className="text-base">
              Let&apos;s create your first project. You can develop your
              business idea over time, get feedback from mentors, and publish
              when ready.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="flex items-start gap-3">
              <div className="text-2xl">💡</div>
              <div>
                <h4 className="font-medium text-foreground">Build in Public</h4>
                <p className="text-sm text-muted-foreground">
                  Document your pivots and get real feedback from Buffalo
                  mentors
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="text-2xl">💾</div>
              <div>
                <h4 className="font-medium text-foreground">
                  Auto-Save Everything
                </h4>
                <p className="text-sm text-muted-foreground">
                  Your work syncs automatically. Come back anytime, from any
                  device
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="text-2xl">🚀</div>
              <div>
                <h4 className="font-medium text-foreground">
                  Publish When Ready
                </h4>
                <p className="text-sm text-muted-foreground">
                  Share your project with the Buffalo community and beyond
                </p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={() => setShowWelcomeModal(false)}
              className="w-full"
              size="lg"
            >
              Let&apos;s get started
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
        <header>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            New project
          </p>
          <h1 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">
            Add your project
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Just a name and description to get started. You can publish it right
            away or use workspace tools to develop your idea over time.
          </p>
        </header>
        {combinedError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-5" />
            <AlertTitle>We couldn&apos;t create your project</AlertTitle>
            <AlertDescription>{combinedError}</AlertDescription>
          </Alert>
        ) : null}

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]"
          noValidate
        >
          <section className="space-y-6">
            <div className="space-y-2">
              <Label
                htmlFor="project-name"
                className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70"
              >
                Project name
              </Label>
              <Input
                id="project-name"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="Buffalo Micro Mobility"
                autoFocus
              />
              {projectNameError ? (
                <p className="text-xs text-destructive">{projectNameError}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Use something teammates and mentors will recognize.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="project-description"
                className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70"
              >
                Description
              </Label>
              <Textarea
                id="project-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What problem are you tackling and how are you approaching it?"
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                This seeds your business model canvas; keep it high-level for
                now.
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                Stage
              </Label>
              <Select
                value={stage}
                onValueChange={(value) => setStage(value as ProjectStage)}
              >
                <SelectTrigger aria-label="Project stage">
                  <SelectValue placeholder="Select your stage" />
                </SelectTrigger>
                <SelectContent>
                  {STAGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedStage ? (
                <p className="text-xs text-muted-foreground">
                  {selectedStage.helper}
                </p>
              ) : null}
            </div>

            <div className="space-y-3">
              <Label
                htmlFor="project-tags"
                className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70"
              >
                Tags
              </Label>
              <div className="flex flex-wrap gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <TagIcon className="size-4 shrink-0 text-muted-foreground" />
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
                    placeholder="Search or add a tag"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleAddTag(tagInput)}
                  disabled={!tagInput.trim()}
                >
                  <Plus className="size-4" />
                  Add
                </Button>
              </div>
              {tags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="flex items-center gap-1"
                    >
                      {tag}
                      <button
                        type="button"
                        className="rounded-full p-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remove ${tag} tag`}
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Add tags so mentors and students can discover relevant
                  projects.
                </p>
              )}
              {filteredSuggestions.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {filteredSuggestions.map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion}
                      className="rounded-full border border-white/10 px-3 py-1 text-xs text-muted-foreground transition hover:border-white/25 hover:text-foreground"
                      onClick={() => handleAddTag(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                  Buffalo affiliation
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Toggle on if the founding team lives, studies, or builds in
                  Western New York. We prioritize these projects when pairing
                  with local mentors.
                </p>
              </div>
              <Switch
                checked={isBuffaloAffiliated}
                onCheckedChange={setIsBuffaloAffiliated}
                aria-label="Buffalo affiliation"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={disableSubmit}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Creating…
                  </>
                ) : (
                  "Create project"
                )}
              </Button>
            </div>
          </section>

          <aside className="space-y-6 rounded-2xl border border-white/5 bg-white/[0.03] p-6 text-sm text-muted-foreground">
            <section className="space-y-2">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                Preview
              </p>
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#0b0d0f]/60 p-4">
                <h2 className="text-base font-semibold text-foreground">
                  {projectName.trim() || "Untitled project"}
                </h2>
                <p className="text-xs leading-5 text-muted-foreground">
                  {description.trim() ||
                    "Tell us what you are building to kickstart your business model canvas."}
                </p>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {selectedStage ? (
                    <Badge variant="secondary">{selectedStage.label}</Badge>
                  ) : null}
                  <Badge variant="secondary">
                    {isBuffaloAffiliated ? "Buffalo based" : "Remote"}
                  </Badge>
                  {tags.length > 0
                    ? tags.map((tag) => (
                        <Badge key={`preview-${tag}`} variant="secondary">
                          {tag}
                        </Badge>
                      ))
                    : null}
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                What happens next
              </p>
              <ul className="list-disc space-y-2 pl-5 text-xs leading-5 text-muted-foreground">
                <li>We create your workspace with a business model canvas.</li>
                <li>Autosave kicks in as soon as you start editing.</li>
                <li>Publish once the canvas and evidence look solid.</li>
              </ul>
            </section>
          </aside>
        </form>
      </div>
    </>
  );
}
