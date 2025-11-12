"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent, KeyboardEvent } from "react";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";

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
import {
  Badge,
  Button,
  Card,
  Input,
  STAGE_COLORS,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/unified";
import { WorkspaceEditor } from "@/components/workspace/WorkspaceEditor";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  Globe,
  Loader2,
  Lock,
  Plus,
  Save,
  X,
} from "@/icons";
import { firebaseDatabase } from "@/services/firebaseDatabase";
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

interface ShowcaseEditorScreenProps {
  workspaceCode: string;
}

export function ShowcaseEditorScreen({
  workspaceCode,
}: ShowcaseEditorScreenProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const loadWorkspace = useWorkspaceStore((state) => state.loadWorkspace);
  const publishWorkspace = useWorkspaceStore((state) => state.publishWorkspace);
  const unpublishWorkspace = useWorkspaceStore(
    (state) => state.unpublishWorkspace,
  );

  // Tab state from URL
  const tabFromUrl = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"profile" | "workspace">(
    tabFromUrl === "workspace" ? "workspace" : "profile",
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // Form state
  const [projectName, setProjectName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState<ProjectStage>("building");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [isBuffaloAffiliated, setIsBuffaloAffiliated] = useState(true);
  const [location, setLocation] = useState<"buffalo" | "remote">("buffalo");
  const [externalLink, setExternalLink] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Load workspace data
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        await loadWorkspace(workspaceCode);
      } catch (error) {
        console.error("Error loading workspace:", error);
        toast.error("Failed to load project");
      } finally {
        setIsLoading(false);
      }
    };

    void loadData();
  }, [workspaceCode, loadWorkspace]);

  // Populate form when workspace loads
  useEffect(() => {
    if (currentWorkspace && currentWorkspace.code === workspaceCode) {
      setProjectName(currentWorkspace.projectName || "");
      setOneLiner(currentWorkspace.oneLiner || "");
      setDescription(currentWorkspace.description || "");
      setStage(currentWorkspace.stage || "building");
      setTags(currentWorkspace.tags || []);
      setIsBuffaloAffiliated(currentWorkspace.buffaloAffiliated ?? true);
      setLocation(currentWorkspace.location || "buffalo");
      setExternalLink(currentWorkspace.publicLink || "");
      setCoverImageUrl(currentWorkspace.assets?.coverImage || null);
    }
  }, [currentWorkspace, workspaceCode]);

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

  const handleSave = async (e?: FormEvent) => {
    if (e) {
      e.preventDefault();
    }

    if (!projectName.trim()) {
      toast.error("Project name is required");
      return;
    }

    setIsSaving(true);

    try {
      await firebaseDatabase.updateWorkspace(workspaceCode, {
        projectName: projectName.trim(),
        description: description.trim() || oneLiner.trim(),
        stage,
        tags,
        buffaloAffiliated: isBuffaloAffiliated,
        location,
        oneLiner: oneLiner.trim(),
        publicLink: externalLink.trim() || undefined,
      });

      // Reload workspace to show updated data
      await loadWorkspace(workspaceCode);
      toast.success("Project updated successfully");
    } catch (error) {
      console.error("Error updating project:", error);
      toast.error("Failed to update project");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      await publishWorkspace(workspaceCode);
      toast.success("Project published to gallery! 🎉");
    } catch (error) {
      console.error("Error publishing project:", error);
      toast.error("Failed to publish project");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    setIsPublishing(true);
    try {
      await unpublishWorkspace(workspaceCode);
      toast.success("Project unpublished");
    } catch (error) {
      console.error("Error unpublishing project:", error);
      toast.error("Failed to unpublish project");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCoverImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    // Validate file size (max 5MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      toast.error("Image must be smaller than 5MB");
      return;
    }

    setIsUploadingCover(true);
    setUploadProgress(0);

    try {
      const downloadURL = await firebaseDatabase.uploadCoverImage(
        workspaceCode,
        file,
        {
          onProgress: (progress) => setUploadProgress(progress),
        },
      );

      setCoverImageUrl(downloadURL);
      await loadWorkspace(workspaceCode);
      toast.success("Cover image uploaded successfully");
    } catch (error) {
      console.error("Error uploading cover image:", error);
      toast.error("Failed to upload cover image");
    } finally {
      setIsUploadingCover(false);
      setUploadProgress(0);
      // Reset file input
      event.target.value = "";
    }
  };

  const handleRemoveCoverImage = async () => {
    if (!coverImageUrl) {
      return;
    }

    setIsUploadingCover(true);
    try {
      await firebaseDatabase.deleteCoverImage(workspaceCode);
      setCoverImageUrl(null);
      await loadWorkspace(workspaceCode);
      toast.success("Cover image removed");
    } catch (error) {
      console.error("Error removing cover image:", error);
      toast.error("Failed to remove cover image");
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleTabChange = (tab: string) => {
    const newTab = tab as "profile" | "workspace";
    setActiveTab(newTab);
    // Update URL without page reload
    const params = new URLSearchParams(searchParams.toString());
    if (newTab === "workspace") {
      params.set("tab", "workspace");
    } else {
      params.delete("tab");
    }
    router.push(`/showcase/${workspaceCode}?${params.toString()}`, {
      scroll: false,
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading project...</p>
        </div>
      </div>
    );
  }

  if (!currentWorkspace || currentWorkspace.code !== workspaceCode) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Project Not Found</AlertTitle>
          <AlertDescription>
            The project you&apos;re looking for doesn&apos;t exist or you
            don&apos;t have access to it.
          </AlertDescription>
        </Alert>
        <Button
          variant="outline"
          onClick={() => router.push("/dashboard")}
          className="mt-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const isPublished = currentWorkspace.isPublic;
  const publicUrl = currentWorkspace.slug
    ? `/p/${currentWorkspace.slug}`
    : undefined;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Link href="/dashboard">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground mb-2">
              Edit Project
            </h1>
            <p className="text-muted-foreground">
              Update your project details and manage visibility
            </p>
          </div>

          {/* Publish Status & Actions */}
          <div className="flex items-center gap-3">
            {isPublished ? (
              <>
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 text-primary border border-primary/20">
                  <Globe className="h-4 w-4" />
                  <span className="text-sm font-medium">Published</span>
                </div>
                {publicUrl && (
                  <Link href={publicUrl} target="_blank">
                    <Button variant="outline" size="sm">
                      <Eye className="h-4 w-4 mr-2" />
                      View Public
                    </Button>
                  </Link>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleUnpublish()}
                  disabled={isPublishing}
                >
                  {isPublishing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Lock className="h-4 w-4 mr-2" />
                  )}
                  Unpublish
                </Button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted text-muted-foreground">
                  <Lock className="h-4 w-4" />
                  <span className="text-sm font-medium">Private</span>
                </div>
                <Button
                  size="sm"
                  onClick={() => void handlePublish()}
                  disabled={isPublishing}
                >
                  {isPublishing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Globe className="h-4 w-4 mr-2" />
                  )}
                  Publish to Gallery
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="mb-8">
        <TabsList className="w-full justify-start border-b border-border rounded-none bg-transparent p-0">
          <TabsTrigger
            value="profile"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-6 py-3"
          >
            Details
          </TabsTrigger>
          <TabsTrigger
            value="workspace"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-6 py-3"
          >
            Business Model
          </TabsTrigger>
        </TabsList>

        {/* Details Tab */}
        <TabsContent value="profile" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Form - 2 columns */}
            <div className="lg:col-span-2">
              <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
                {/* Project Name */}
                <div className="space-y-2">
                  <Label htmlFor="projectName" className="text-sm font-medium">
                    Project Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="projectName"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g., Buffalo Food Bank App"
                    required
                    maxLength={100}
                  />
                </div>

                {/* One-liner */}
                <div className="space-y-2">
                  <Label htmlFor="oneLiner" className="text-sm font-medium">
                    One-line Pitch
                  </Label>
                  <Input
                    id="oneLiner"
                    value={oneLiner}
                    onChange={(e) => setOneLiner(e.target.value)}
                    placeholder="A quick tagline that describes what you're building..."
                    maxLength={120}
                  />
                  <p className="text-xs text-muted-foreground">
                    This will appear on your gallery card
                  </p>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description" className="text-sm font-medium">
                    Description
                  </Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell us more about your project..."
                    rows={4}
                    maxLength={1000}
                  />
                </div>

                {/* Cover Image */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Cover Image{" "}
                    <span className="text-muted-foreground font-normal">
                      (optional)
                    </span>
                  </Label>

                  {coverImageUrl ? (
                    <div className="space-y-3">
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted">
                        <img
                          src={coverImageUrl}
                          alt="Cover"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleRemoveCoverImage()}
                        disabled={isUploadingCover}
                      >
                        {isUploadingCover ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <X className="h-4 w-4 mr-2" />
                        )}
                        Remove Cover Image
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-center w-full">
                        <label
                          htmlFor="cover-upload"
                          className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            {isUploadingCover ? (
                              <>
                                <Loader2 className="h-8 w-8 mb-2 text-muted-foreground animate-spin" />
                                <p className="text-sm text-muted-foreground">
                                  Uploading... {uploadProgress}%
                                </p>
                              </>
                            ) : (
                              <>
                                <Plus className="h-8 w-8 mb-2 text-muted-foreground" />
                                <p className="text-sm text-muted-foreground">
                                  Click to upload cover image
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                  PNG, JPG up to 5MB
                                </p>
                              </>
                            )}
                          </div>
                          <input
                            id="cover-upload"
                            type="file"
                            className="hidden"
                            accept="image/*"
                            onChange={(e) => void handleCoverImageUpload(e)}
                            disabled={isUploadingCover}
                          />
                        </label>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        A hero image for your project profile (recommended
                        1200x630px)
                      </p>
                    </div>
                  )}
                </div>

                {/* Stage */}
                <div className="space-y-2">
                  <Label htmlFor="stage" className="text-sm font-medium">
                    Project Stage
                  </Label>
                  <Select
                    value={stage}
                    onValueChange={(value) => setStage(value as ProjectStage)}
                  >
                    <SelectTrigger id="stage">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex flex-col">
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
                <div className="space-y-2">
                  <Label htmlFor="tags" className="text-sm font-medium">
                    Tags
                  </Label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="pl-2 pr-1"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1 hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="tags"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      placeholder="Add a tag..."
                      maxLength={20}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddTag}
                      disabled={!tagInput.trim() || tags.length >= 10}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {TAG_SUGGESTIONS.filter((s) => !tags.includes(s))
                      .slice(0, 6)
                      .map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            if (tags.length < 10) {
                              setTags([...tags, suggestion]);
                            }
                          }}
                          className="text-xs px-2 py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
                        >
                          + {suggestion}
                        </button>
                      ))}
                  </div>
                </div>

                {/* External Link */}
                <div className="space-y-2">
                  <Label htmlFor="externalLink" className="text-sm font-medium">
                    Website or GitHub Link
                  </Label>
                  <Input
                    id="externalLink"
                    type="url"
                    value={externalLink}
                    onChange={(e) => setExternalLink(e.target.value)}
                    placeholder="https://..."
                  />
                  <p className="text-xs text-muted-foreground">
                    Link to your live project, GitHub repo, or product page
                  </p>
                </div>

                {/* Location */}
                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium">
                    Location
                  </Label>
                  <Select
                    value={location}
                    onValueChange={(value) =>
                      setLocation(value as "buffalo" | "remote")
                    }
                  >
                    <SelectTrigger id="location">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="buffalo">Buffalo-based</SelectItem>
                      <SelectItem value="remote">Remote</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Buffalo Affiliated */}
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="buffalo-affiliated"
                      className="text-sm font-medium"
                    >
                      Buffalo-affiliated Project
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Are you affiliated with UB, local schools, or Buffalo
                      organizations?
                    </p>
                  </div>
                  <Switch
                    id="buffalo-affiliated"
                    checked={isBuffaloAffiliated}
                    onCheckedChange={setIsBuffaloAffiliated}
                  />
                </div>

                {/* Save Button */}
                <div className="flex gap-3 pt-4 border-t">
                  <Button
                    type="submit"
                    disabled={!projectName.trim() || isSaving}
                    className="flex-1"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </div>

            {/* Preview Sidebar - 1 column */}
            <div className="lg:col-span-1">
              <div className="sticky top-8">
                <h3 className="text-sm font-semibold text-foreground mb-3">
                  Gallery Preview
                </h3>
                <Card className="overflow-hidden">
                  <div className="aspect-video bg-gradient-to-br from-primary/10 via-primary/5 to-background relative">
                    {currentWorkspace.assets?.coverImage ? (
                      <img
                        src={currentWorkspace.assets.coverImage}
                        alt={projectName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        No cover image
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className="font-semibold text-base truncate">
                        {projectName || "Project Name"}
                      </h4>
                      {stage && (
                        <Badge
                          variant="outline"
                          className="text-xs shrink-0"
                          style={{
                            borderColor:
                              STAGE_COLORS[stage]?.border ||
                              STAGE_COLORS.idea.border,
                            color:
                              STAGE_COLORS[stage]?.text ||
                              STAGE_COLORS.idea.text,
                          }}
                        >
                          {stage}
                        </Badge>
                      )}
                    </div>
                    {oneLiner && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {oneLiner}
                      </p>
                    )}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tags.slice(0, 3).map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="text-xs"
                          >
                            {tag}
                          </Badge>
                        ))}
                        {tags.length > 3 && (
                          <Badge variant="secondary" className="text-xs">
                            +{tags.length - 3}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
                <p className="text-xs text-muted-foreground mt-2">
                  This is how your project will appear in the gallery
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Business Model Tab */}
        <TabsContent value="workspace" className="mt-6">
          <WorkspaceEditor workspaceId={workspaceCode} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
