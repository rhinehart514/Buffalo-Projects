"use client";

import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from "firebase/storage";
import { Camera, Globe, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { toast } from "sonner";

import {
  Button,
  CardButton,
  Filter,
  Input,
  Select,
  Surface,
} from "@/components/ui-next";
import { storage } from "@/services/firebase";
import type { ProjectCategory } from "@/types/domain";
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
  const [parsing, setParsing] = useState(false);

  // Paste a repo/live URL and we read its title + one-liner — the same
  // enrichment the /join flow does, so adding a project in-app isn't manual.
  // Only fills blank fields (never clobbers what the builder typed) and skips
  // the URL-as-title fallback when the link couldn't be read.
  const autofillFromUrl = useCallback(
    async (url: string) => {
      const trimmed = url.trim();
      if (!trimmed || (title.trim() && description.trim())) {
        return;
      }
      setParsing(true);
      try {
        const res = await fetch("/api/artifacts/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: trimmed }),
        });
        if (!res.ok) {
          return; // leave fields for manual entry
        }
        const data = (await res.json()) as {
          artifact?: {
            title?: string;
            description?: string;
            enriched?: boolean;
          };
        };
        const artifact = data.artifact;
        if (!artifact) {
          return;
        }
        if (artifact.enriched !== false && artifact.title) {
          setTitle((current) => current || artifact.title!);
        }
        if (artifact.description) {
          setDescription((current) => current || artifact.description!);
        }
      } catch (err) {
        logger.error("Project autofill failed:", err);
      } finally {
        setParsing(false);
      }
    },
    [title, description],
  );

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

      // The request was ok but the response carried no project id — don't claim
      // success and close, which would silently drop the user back on /app with
      // nothing to open. Treat a missing id as the failure it is.
      if (!newProjectId) {
        toast.error("Could not create project");
        return;
      }

      toast.success("Project created from photo");
      resetAll();
      onClose();
      onCreated();
      router.push(`/app/${newProjectId}`);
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <Surface
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        variant="raised"
        radius="lg"
        padding="none"
        className="animate-in max-h-[88vh] w-full max-w-[480px] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <p className="eyebrow">Project</p>
            <h2
              id="new-project-title"
              className="mt-1 text-[17px] font-semibold text-foreground"
            >
              New project
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleClose}
            aria-label="Close modal"
          >
            <X size={18} strokeWidth={1.8} />
          </Button>
        </div>

        {/* Body */}
        <div className="px-5 py-5">
          {/* Mode tabs */}
          <Surface
            variant="accent"
            radius="sm"
            padding="none"
            className="flex gap-1 p-1"
          >
            <Filter
              type="button"
              tone="quiet"
              active={mode === "url"}
              onClick={() => setMode("url")}
              className="flex-1 gap-2 text-[13px]"
            >
              <Globe size={14} strokeWidth={1.5} />
              From a link
            </Filter>
            <Filter
              type="button"
              tone="quiet"
              active={mode === "photo"}
              onClick={() => setMode("photo")}
              className="flex-1 gap-2 text-[13px]"
            >
              <Camera size={14} strokeWidth={1.5} />
              From a photo
            </Filter>
          </Surface>

          {mode === "url" ? (
            <div className="mt-5 flex flex-col gap-4">
              {/* Paste-first: the link drives autofill, so it leads. Name and
                  one-liner sit below where the parsed values land. */}
              <p className="text-[12px] leading-5 text-foreground-secondary">
                Paste a repo or live link and we&rsquo;ll read the name and
                one-liner. You can edit anything.
              </p>
              <div>
                <label htmlFor="project-live" className="eyebrow mb-2 block">
                  Live URL{" "}
                  <span className="font-normal text-foreground-secondary/60">
                    (optional)
                  </span>
                </label>
                <Input
                  id="project-live"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  onBlur={(e) => void autofillFromUrl(e.target.value)}
                  placeholder="https://myproject.com"
                />
              </div>
              <div>
                <label htmlFor="project-repo" className="eyebrow mb-2 block">
                  Repo URL{" "}
                  <span className="font-normal text-foreground-secondary/60">
                    (optional)
                  </span>
                </label>
                <Input
                  id="project-repo"
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  onBlur={(e) => void autofillFromUrl(e.target.value)}
                  placeholder="https://github.com/you/repo"
                />
              </div>
              <div>
                <label htmlFor="project-title" className="eyebrow mb-2 block">
                  Name
                  {parsing && (
                    <span className="ml-2 font-normal text-foreground-secondary/60">
                      reading link…
                    </span>
                  )}
                </label>
                <Input
                  id="project-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="My project"
                />
              </div>
              <div>
                <label
                  htmlFor="project-description"
                  className="eyebrow mb-2 block"
                >
                  One-liner
                </label>
                <Input
                  id="project-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What it does in one sentence"
                />
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="hidden"
                aria-label="Upload project photo"
              />

              <CardButton
                type="button"
                variant="interactive"
                padding="none"
                radius="lg"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="relative flex aspect-[4/3] items-center justify-center border-dashed bg-muted/45 hover:bg-muted"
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
              </CardButton>

              <div>
                <label htmlFor="project-caption" className="eyebrow mb-2 block">
                  What did you build?{" "}
                  <span className="font-normal text-foreground-secondary/60">
                    (one sentence)
                  </span>
                </label>
                <Input
                  id="project-caption"
                  type="text"
                  value={caption}
                  maxLength={CAPTION_MAX}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="A sourdough loaf for the Saturday market"
                />
                <p className="mt-1 text-right text-[11px] text-foreground-secondary">
                  {caption.length}/{CAPTION_MAX}
                </p>
              </div>

              <div>
                <label
                  htmlFor="project-category"
                  className="eyebrow mb-2 block"
                >
                  Category
                </label>
                <Select
                  id="project-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ProjectCategory)
                  }
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
          <Button variant="ghost" size="md" onClick={handleClose}>
            Cancel
          </Button>
          {mode === "url" ? (
            <Button
              variant="primary"
              size="md"
              onClick={() => void handleCreateFromUrl()}
              disabled={creating || !title.trim()}
            >
              {creating ? "Creating…" : "Create"}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={() => void handleCreateFromPhoto()}
              disabled={
                creating || uploading || !uploadedUrl || !caption.trim()
              }
            >
              {creating ? "Creating…" : "Create from photo"}
            </Button>
          )}
        </div>
      </Surface>
    </div>
  );
}
