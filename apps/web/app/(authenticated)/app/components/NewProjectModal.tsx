"use client";

import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from "firebase/storage";
import { Camera, Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { storage } from "@/services/firebase";
import type { ProjectCategory } from "@/types/accelerator";
import { logger } from "@/utils/logger";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  initialMode?: "url" | "photo";
}

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const CAPTION_MAX = 160;

// Lead with a horizontal spread of categories — software is one of many.
const CATEGORY_OPTIONS: Array<{ value: ProjectCategory; label: string }> = [
  { value: "creative", label: "Creative" },
  { value: "small-business", label: "Small business" },
  { value: "food-bev", label: "Food and beverage" },
  { value: "research", label: "Research" },
  { value: "design", label: "Design" },
  { value: "software", label: "Software" },
  { value: "community", label: "Community" },
  { value: "services", label: "Services" },
  { value: "ai-workflow", label: "AI workflow" },
  { value: "business", label: "Business" },
  { value: "indie", label: "Indie" },
  { value: "nonprofit", label: "Nonprofit" },
  { value: "open-source", label: "Open source" },
  { value: "retail", label: "Retail" },
  { value: "startup", label: "Startup" },
  { value: "other", label: "Other" },
];

export function NewProjectModal({
  open,
  onClose,
  onCreated,
  initialMode = "url",
}: NewProjectModalProps) {
  const router = useRouter();

  const [mode, setMode] = useState<"url" | "photo">(initialMode);

  // URL-mode state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");

  // Photo-mode state
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState<ProjectCategory>("creative");
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [creating, setCreating] = useState(false);

  // Reset to initialMode whenever the modal opens
  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  // Cleanup preview blob URL on unmount / change
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const resetAll = () => {
    setTitle("");
    setDescription("");
    setRepoUrl("");
    setLiveUrl("");
    setCaption("");
    setCategory("creative");
    setUploadedUrl(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setUploading(false);
    setUploadProgress(0);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  // ─── URL mode ──────────────────────────────────────────────────────
  const handleCreateFromUrl = async () => {
    if (!title.trim()) {
      toast.error("Project name is required");
      return;
    }
    setCreating(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          githubRepoUrl: repoUrl.trim() || undefined,
          projectUrl: liveUrl.trim() || undefined,
          privacy: "link",
        }),
      });
      if (!res.ok) {
        toast.error("Could not create project");
        return;
      }
      toast.success("Project created");
      resetAll();
      onClose();
      onCreated();
    } catch {
      toast.error("Could not create project");
    } finally {
      setCreating(false);
    }
  };

  // ─── Photo mode ────────────────────────────────────────────────────
  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Please select a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error("Image must be under 10MB.");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    void uploadPhoto(file);
  };

  const uploadPhoto = async (file: File) => {
    if (!storage) {
      toast.error("Storage is not available.");
      return;
    }

    const { getAuth } = await import("firebase/auth");
    const currentUser = getAuth().currentUser;
    if (!currentUser) {
      toast.error("Sign in required");
      return;
    }
    const userId = currentUser.uid;

    setUploading(true);
    setUploadProgress(0);
    setUploadedUrl(null);

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const timestamp = Date.now();
      const pendingId = `pending-${timestamp}`;
      // Path matches storage.rules: project-images/{userId}/{workspaceCode}/{fileName}
      // The middle segment is a pre-project ID; the project document is
      // created server-side after upload, with the storage URL as cover.
      const path = `project-images/${userId}/${pendingId}/${timestamp}.${ext}`;
      const ref = storageRef(storage, path);

      const task = uploadBytesResumable(ref, file, { contentType: file.type });

      await new Promise<void>((resolve, reject) => {
        task.on(
          "state_changed",
          (snapshot) => {
            const pct = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setUploadProgress(pct);
          },
          (err) => reject(err),
          () => resolve(),
        );
      });

      const downloadUrl = await getDownloadURL(task.snapshot.ref);
      setUploadedUrl(downloadUrl);
      toast.success("Photo uploaded");
    } catch (err) {
      logger.error("Project photo upload failed:", err);
      toast.error("Upload failed. Please try again.");
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(null);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleCreateFromPhoto = async () => {
    if (!uploadedUrl) {
      toast.error("Add a photo first");
      return;
    }
    const captionTrimmed = caption.trim();
    if (!captionTrimmed) {
      toast.error("Add a one-sentence caption");
      return;
    }

    setCreating(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }

      const titleFromCaption = captionTrimmed.slice(0, 80).trim();
      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: titleFromCaption,
          description: "",
          category,
          coverImageUrl: uploadedUrl,
          privacy: "private",
        }),
      });

      if (!res.ok) {
        toast.error("Could not create project");
        return;
      }

      const data = (await res.json()) as {
        project?: { id?: string };
      };
      const newProjectId = data.project?.id;

      toast.success("Project created from photo");
      resetAll();
      onClose();
      onCreated();
      if (newProjectId) {
        router.push(`/app/projects/${newProjectId}`);
      }
    } catch {
      toast.error("Could not create project");
    } finally {
      setCreating(false);
    }
  };

  if (!open) {
    return null;
  }

  const displayImage = previewUrl ?? uploadedUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <button
        type="button"
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        onClick={handleClose}
        aria-label="Close modal"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-glass-border bg-glass-fill-strong p-6 shadow-2xl backdrop-blur-surface">
        <h2 className="text-[18px] font-semibold text-foreground">
          New project
        </h2>

        {/* Mode tabs */}
        <div className="mt-4 flex gap-1 rounded-xl border border-glass-border bg-glass-fill p-1">
          <button
            type="button"
            onClick={() => setMode("url")}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
              mode === "url"
                ? "bg-glass-fill-elevated text-foreground"
                : "text-foreground-secondary hover:text-foreground",
            )}
          >
            <Globe size={14} strokeWidth={1.5} />
            From a link
          </button>
          <button
            type="button"
            onClick={() => setMode("photo")}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
              mode === "photo"
                ? "bg-glass-fill-elevated text-foreground"
                : "text-foreground-secondary hover:text-foreground",
            )}
          >
            <Camera size={14} strokeWidth={1.5} />
            From a photo
          </button>
        </div>

        {mode === "url" ? (
          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="project-title"
                className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
              >
                Name
              </label>
              <input
                id="project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="My project"
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
            </div>
            <div>
              <label
                htmlFor="project-description"
                className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
              >
                One-liner
              </label>
              <input
                id="project-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What it does in one sentence"
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
            </div>
            <div>
              <label
                htmlFor="project-repo"
                className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
              >
                Repo URL{" "}
                <span className="font-normal text-foreground-secondary/60">
                  (optional)
                </span>
              </label>
              <input
                id="project-repo"
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/you/repo"
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
            </div>
            <div>
              <label
                htmlFor="project-live"
                className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
              >
                Live URL{" "}
                <span className="font-normal text-foreground-secondary/60">
                  (optional)
                </span>
              </label>
              <input
                id="project-live"
                type="url"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://myproject.com"
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Upload project photo"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className={cn(
                "relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-glass-border bg-glass-fill transition-colors hover:border-glass-border-hover hover:bg-glass-fill-elevated",
                uploading && "cursor-not-allowed opacity-80",
              )}
            >
              {displayImage ? (
                <img
                  src={displayImage}
                  alt="Project photo preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
                  <Camera
                    size={28}
                    strokeWidth={1.5}
                    className="text-foreground-secondary"
                  />
                  <span className="text-[13px] font-medium text-foreground">
                    Tap to add a photo
                  </span>
                  <span className="text-[12px] text-foreground-secondary">
                    JPG, PNG, or WebP. Max 10MB.
                  </span>
                </div>
              )}
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                  <div className="text-[14px] font-medium text-foreground">
                    {uploadProgress}%
                  </div>
                </div>
              )}
            </button>

            <div>
              <label
                htmlFor="project-caption"
                className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
              >
                What did you build?{" "}
                <span className="font-normal text-foreground-secondary/60">
                  (one sentence)
                </span>
              </label>
              <input
                id="project-caption"
                type="text"
                value={caption}
                maxLength={CAPTION_MAX}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="A sourdough loaf for the Saturday market"
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
              <p className="mt-1 text-right text-[11px] text-foreground-secondary">
                {caption.length}/{CAPTION_MAX}
              </p>
            </div>

            <div>
              <label
                htmlFor="project-category"
                className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
              >
                Category
              </label>
              <select
                id="project-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ProjectCategory)
                }
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" size="md" onClick={handleClose}>
            Cancel
          </Button>
          {mode === "url" ? (
            <Button
              variant="secondary"
              size="md"
              onClick={() => void handleCreateFromUrl()}
              disabled={creating}
            >
              {creating ? "Creating..." : "Create"}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="md"
              onClick={() => void handleCreateFromPhoto()}
              disabled={creating || uploading || !uploadedUrl || !caption.trim()}
            >
              {creating ? "Creating..." : "Create from photo"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
