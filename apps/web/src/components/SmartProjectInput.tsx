"use client";

import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from "firebase/storage";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Upload } from "@/icons";
import { getIdToken } from "@/lib/getIdToken";
import { detectSource } from "@/lib/sourceDetection";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { storage } from "@/services/firebase";
import { logger } from "@/utils/logger";

/**
 * The one-box project input, shared by every in-app "add a project" surface.
 * Paste a link, describe what you shipped, or drop a file/screenshot — the
 * artifact engine (same as /join) extracts it and the project is created
 * IMMEDIATELY, private, with a toast linking to it for adjustments. No tabs,
 * no field forms, no confirmation step: create first, refine in the workspace.
 */

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PDF_TYPE = "application/pdf";
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

type Busy = null | { label: string };

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read file"));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export function SmartProjectInput({
  onCreated,
  autoFocus,
  className,
  initialValue = "",
}: {
  /** Fires after a project exists (id from the create response). */
  onCreated?: (projectId: string | null) => void;
  autoFocus?: boolean;
  className?: string;
  initialValue?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState<Busy>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const liveSource = detectSource(value);

  const createProject = async (
    artifact: ParsedArtifact,
    extras?: { coverImageUrl?: string },
  ): Promise<void> => {
    setBusy({ label: "Adding to your work…" });
    const token = await getIdToken();
    if (!token) {
      toast.error("Sign in required.");
      setBusy(null);
      return;
    }
    const isGithub = artifact.type === "github";
    const title = artifact.title?.trim() || "Untitled project — give it a name";
    const res = await fetch("/api/builder/projects", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title,
        description: artifact.description?.trim() || undefined,
        githubRepoUrl: isGithub ? artifact.sourceUrl : undefined,
        projectUrl: !isGithub ? artifact.sourceUrl : undefined,
        privacy: "private",
        primarySkills: (artifact.metadata?.topics ?? []).slice(0, 8),
        evidenceBindings: {
          customUrls: (artifact.evidenceLinks ?? []).filter(Boolean),
        },
        ...(artifact.category ? { category: artifact.category } : {}),
        ...(extras?.coverImageUrl
          ? { coverImageUrl: extras.coverImageUrl }
          : {}),
      }),
    });
    if (!res.ok) {
      toast.error(
        res.status === 429
          ? "Rate limit hit — wait a minute and try again."
          : "Couldn't create the project. Try again.",
      );
      setBusy(null);
      return;
    }
    const data = (await res.json().catch(() => ({}))) as {
      project?: { id?: string };
    };
    const id = data.project?.id ?? null;
    // The log is the product's spine — a created project must appear there,
    // not only in the projects filter. Non-blocking; the project exists
    // either way.
    if (id) {
      void fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: `Added ${title}`,
          projectId: id,
          sourceUrl: artifact.sourceUrl || undefined,
          visibility: "private",
        }),
      }).catch((err) =>
        logger.error("Log entry for created project failed:", err),
      );
    }
    toast.success(`"${title}" added — private`, {
      action: id
        ? { label: "Open", onClick: () => router.push(`/app/${id}`) }
        : undefined,
    });
    setValue("");
    setBusy(null);
    onCreated?.(id);
  };

  const submitText = async () => {
    const input = value.trim();
    if (!input || busy) {
      return;
    }
    setBusy({ label: "Reading…" });
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        setBusy(null);
        return;
      }
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ input: input.slice(0, 4096) }),
      });
      if (!res.ok) {
        toast.error(
          res.status === 429
            ? "Rate limit hit — wait a minute and try again."
            : "Couldn't read that. Try a link or one sentence.",
        );
        setBusy(null);
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      await createProject(artifact);
    } catch (err) {
      logger.error("Smart input parse failed:", err);
      toast.error("Network error. Try again.");
      setBusy(null);
    }
  };

  const ingestFile = async (file: File) => {
    if (busy) {
      return;
    }
    try {
      if (IMAGE_TYPES.has(file.type)) {
        if (file.size > MAX_FILE_SIZE) {
          toast.error("Image must be under 10MB.");
          return;
        }
        if (!storage) {
          toast.error("Storage is not available.");
          return;
        }
        const { getAuth } = await import("firebase/auth");
        const uid = getAuth().currentUser?.uid;
        if (!uid) {
          toast.error("Sign in required.");
          return;
        }
        // Upload (becomes the cover) and AI-read (names it) in parallel.
        setBusy({ label: "Uploading…" });
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const stamp = Date.now();
        const path = `project-images/${uid}/pending-${stamp}/${stamp}.${ext}`;
        const upload = (async () => {
          const task = uploadBytesResumable(storageRef(storage, path), file, {
            contentType: file.type,
          });
          await new Promise<void>((resolve, reject) => {
            task.on(
              "state_changed",
              (snap) =>
                setBusy({
                  label: `Uploading ${Math.round((snap.bytesTransferred / snap.totalBytes) * 100)}%…`,
                }),
              reject,
              () => resolve(),
            );
          });
          return getDownloadURL(task.snapshot.ref);
        })();
        const extracted = (async (): Promise<ParsedArtifact | null> => {
          try {
            const token = await getIdToken();
            const data = await fileToBase64(file);
            const res = await fetch("/api/artifacts/extract", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                data,
                mimeType: file.type,
                filename: file.name,
              }),
            });
            if (!res.ok) {
              return null;
            }
            const parsed = (await res.json()) as {
              artifact?: ParsedArtifact;
              artifacts?: ParsedArtifact[];
            };
            return parsed.artifact ?? parsed.artifacts?.[0] ?? null;
          } catch {
            return null;
          }
        })();
        const [coverImageUrl, artifact] = await Promise.all([
          upload,
          extracted,
        ]);
        // No fabrication: when AI couldn't read the image, the filename the
        // builder chose is the honest title.
        const fallback: ParsedArtifact = {
          type: "text",
          title: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
          description: "",
        } as ParsedArtifact;
        await createProject(artifact ?? fallback, { coverImageUrl });
        return;
      }

      if (file.type === PDF_TYPE) {
        if (file.size > MAX_FILE_SIZE) {
          toast.error("PDF must be under 10MB.");
          return;
        }
        setBusy({ label: "Reading with AI…" });
        const token = await getIdToken();
        const data = await fileToBase64(file);
        const res = await fetch("/api/artifacts/extract", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            data,
            mimeType: file.type,
            filename: file.name,
          }),
        });
        if (!res.ok) {
          toast.error(
            res.status === 429
              ? "Rate limit hit — try again in an hour."
              : "Couldn't read that PDF.",
          );
          setBusy(null);
          return;
        }
        const parsed = (await res.json()) as {
          artifact?: ParsedArtifact;
          artifacts?: ParsedArtifact[];
        };
        const artifact = parsed.artifact ?? parsed.artifacts?.[0];
        if (!artifact) {
          toast.error("Nothing readable in that PDF.");
          setBusy(null);
          return;
        }
        await createProject(artifact);
        return;
      }

      // Text-like file: read locally, parse like a paste.
      setBusy({ label: "Reading…" });
      const text = await file.text().catch(() => "");
      if (!text.trim()) {
        toast.error("No readable text in that file.");
        setBusy(null);
        return;
      }
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        setBusy(null);
        return;
      }
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ input: text.slice(0, 4096) }),
      });
      if (!res.ok) {
        toast.error("Couldn't parse that file.");
        setBusy(null);
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      await createProject(artifact);
    } catch (err) {
      logger.error("Smart input file ingest failed:", err);
      toast.error("Couldn't read that file.");
      setBusy(null);
    }
  };

  const onFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) {
      return;
    }
    if (list.length > 1) {
      toast.info("Add one file at a time. The first file was selected.");
    }
    void ingestFile(list[0]!);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) {
      onFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className={className}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          "rounded-card transition-colors",
          dragging && "ring-2 ring-success/40",
        )}
      >
        <Textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void submitText();
            }
          }}
          placeholder="Paste a link, describe what you shipped, or drop a file/screenshot…"
          rows={3}
          disabled={Boolean(busy)}
          autoFocus={autoFocus}
          className="text-[13.5px]"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p
          className="min-h-4 flex-1 text-[11.5px] leading-4 text-foreground-tertiary"
          aria-live="polite"
        >
          {busy ? (
            busy.label
          ) : value.trim() && liveSource.kind !== "empty" ? (
            <>
              <span
                className={cn(
                  "font-medium",
                  liveSource.variant === "success"
                    ? "text-success"
                    : "text-foreground-secondary",
                )}
              >
                {liveSource.label} detected
              </span>
              {" — "}
              {liveSource.helper}
            </>
          ) : null}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,.md,.txt,text/*"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              if (e.target.files) {
                onFiles(e.target.files);
              }
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Attach a file or screenshot"
            disabled={Boolean(busy)}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-3.5" strokeWidth={1.6} aria-hidden />
            Attach
          </Button>
          <Button
            type="button"
            variant={value.trim() ? "primary" : "secondary"}
            size="sm"
            disabled={!value.trim() || Boolean(busy)}
            status={busy ? "pending" : undefined}
            onClick={() => void submitText()}
          >
            Add to your work
          </Button>
        </div>
      </div>
    </div>
  );
}
