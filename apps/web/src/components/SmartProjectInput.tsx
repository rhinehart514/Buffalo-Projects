"use client";

import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from "firebase/storage";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import styles from "./SmartProjectInput.module.css";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Trash2,
  RotateCcw,
  LockKeyhole,
  Upload,
} from "@/icons";
import { getIdToken } from "@/lib/http/getIdToken";
import { detectSource } from "@/lib/sourceDetection";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifacts/contract";
import { storage } from "@/services/firebase";
import { logger } from "@/utils/logger";

/** Accepts an idea, link, or file and creates a private Project for continued work. */

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PDF_TYPE = "application/pdf";
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB: image covers go to Storage
// Files read by AI travel as base64 JSON; Vercel rejects bodies over 4.5 MB,
// so 3 MB of raw bytes (about 4 MB encoded) is the most that can arrive.
const MAX_EXTRACT_FILE_SIZE = 3 * 1024 * 1024;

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
  onBusyChange,
}: {
  /** Fires after a project exists (id from the create response). */
  onCreated?: (projectId: string | null) => void;
  autoFocus?: boolean;
  className?: string;
  initialValue?: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState<Busy>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<ParsedArtifact | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState<string | undefined>();
  const [filename, setFilename] = useState("");
  const [localImage, setLocalImage] = useState<string>();
  useEffect(
    () => () => {
      if (localImage) {
        URL.revokeObjectURL(localImage);
      }
    },
    [localImage],
  );
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{
    id: string | null;
    title: string;
  } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const liveSource = detectSource(value);
  const stage = created ? "created" : draft ? "review" : "input";

  useEffect(() => {
    onBusyChange?.(Boolean(busy));
  }, [busy, onBusyChange]);
  useEffect(() => {
    if (stage !== "input") {
      headingRef.current?.focus();
    }
  }, [stage]);

  const reportError = (message: string) => {
    setError(message);
  };
  const reviewProject = (
    artifact: ParsedArtifact,
    extras?: { coverImageUrl?: string },
  ) => {
    setDraft({
      ...artifact,
      title: artifact.title?.trim() ?? "",
      description: artifact.description ?? "",
    });
    setCoverImageUrl(extras?.coverImageUrl);
    if (!extras?.coverImageUrl) {
      setLocalImage(undefined);
    }
    setBusy(null);
    setError("");
  };

  const createProject = async (
    artifact: ParsedArtifact,
    extras?: { coverImageUrl?: string },
  ): Promise<void> => {
    setError("");
    setBusy({ label: "Creating your project…" });
    const token = await getIdToken();
    if (!token) {
      reportError("Sign in required.");
      setBusy(null);
      return;
    }
    const isGithub = artifact.type === "github";
    const title = artifact.title?.trim() || "Untitled project — give it a name";
    const res = await fetch("/api/builder/projects", {
      method: "POST",
      signal: AbortSignal.timeout(20000),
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
      reportError(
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
        signal: AbortSignal.timeout(20000),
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
    setCreated({ id, title });
    setBusy(null);
  };

  const submitText = async () => {
    const input = value.trim();
    if (!input || busy) {
      return;
    }
    setError("");
    if (liveSource.kind === "text" && input.includes("\n")) {
      const [firstLine = "", ...lines] = input.split("\n");
      reviewProject({
        type: "text",
        title: firstLine.trim(),
        description: lines.join("\n").trim(),
      });
      return;
    }
    setBusy({ label: "Preparing your project…" });
    try {
      const token = await getIdToken();
      if (!token) {
        reportError("Sign in required.");
        setBusy(null);
        return;
      }
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ input: input.slice(0, 4096) }),
      });
      if (!res.ok) {
        reportError(
          res.status === 429
            ? "Rate limit hit — wait a minute and try again."
            : "Couldn't read that. Try a link or one sentence.",
        );
        setBusy(null);
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      reviewProject(artifact);
    } catch (err) {
      logger.error("Smart input parse failed:", err);
      reportError("Network error. Try again.");
      setBusy(null);
    }
  };

  const ingestFile = async (file: File) => {
    if (busy) {
      return;
    }
    setError("");
    if (file.size > MAX_FILE_SIZE) {
      reportError("Files must be under 10 MB.");
      return;
    }
    if (
      !IMAGE_TYPES.has(file.type) &&
      file.type !== PDF_TYPE &&
      !file.type.startsWith("text/") &&
      !/\.(md|txt)$/i.test(file.name)
    ) {
      reportError("Choose an image, PDF, or text file.");
      return;
    }
    const previousFilename = filename;
    setFilename(file.name);
    try {
      if (IMAGE_TYPES.has(file.type)) {
        if (file.size > MAX_FILE_SIZE) {
          reportError("Image must be under 10MB.");
          return;
        }
        if (!storage) {
          reportError("Storage is not available.");
          return;
        }
        const { getAuth } = await import("firebase/auth");
        const uid = getAuth().currentUser?.uid;
        if (!uid) {
          reportError("Sign in required.");
          return;
        }
        setLocalImage(URL.createObjectURL(file));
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
          if (file.size > MAX_EXTRACT_FILE_SIZE) {
            // Too large to read with AI; the cover still uploads and the
            // filename becomes the title.
            return null;
          }
          try {
            const token = await getIdToken();
            const data = await fileToBase64(file);
            const res = await fetch("/api/artifacts/extract", {
              method: "POST",
              signal: AbortSignal.timeout(20000),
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
        reviewProject(artifact ?? fallback, { coverImageUrl });
        return;
      }

      if (file.type === PDF_TYPE) {
        if (file.size > MAX_EXTRACT_FILE_SIZE) {
          reportError(
            "PDFs must be under 3 MB. Try a smaller export, or paste a link instead.",
          );
          return;
        }
        setBusy({ label: "Reading with AI…" });
        const token = await getIdToken();
        const data = await fileToBase64(file);
        const res = await fetch("/api/artifacts/extract", {
          method: "POST",
          signal: AbortSignal.timeout(20000),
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
          reportError(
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
          reportError("Nothing readable in that PDF.");
          setBusy(null);
          return;
        }
        reviewProject(artifact);
        return;
      }

      // Text-like file: read locally, parse like a paste.
      setBusy({ label: "Reading…" });
      const text = await file.text().catch(() => "");
      if (!text.trim()) {
        reportError("No readable text in that file.");
        setBusy(null);
        return;
      }
      const token = await getIdToken();
      if (!token) {
        reportError("Sign in required.");
        setBusy(null);
        return;
      }
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ input: text.slice(0, 4096) }),
      });
      if (!res.ok) {
        reportError("Couldn't parse that file.");
        setBusy(null);
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      reviewProject(artifact);
    } catch (err) {
      setLocalImage(undefined);
      setFilename(previousFilename);
      logger.error("Smart input file ingest failed:", err);
      reportError("Couldn't read that file.");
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
    if (!created && !busy && e.dataTransfer?.files?.length) {
      onFiles(e.dataTransfer.files);
    }
  };

  const submitDraft = async () => {
    if (!draft?.title.trim() || busy) {
      return;
    }
    if (draft.description.length > 2000 || draft.title.length > 500) {
      reportError(
        "Use up to 500 characters for the name and 2,000 for the description.",
      );
      return;
    }
    try {
      await createProject(draft, { coverImageUrl });
    } catch (err) {
      logger.error("Project creation failed", err);
      reportError(
        "Couldn’t save your project. Your edits are still here. Try again.",
      );
      setBusy(null);
    }
  };
  const imageSource = localImage || coverImageUrl;
  const clearMaterial = () => {
    setCoverImageUrl(undefined);
    setLocalImage(undefined);
    setFilename("");
    setError("");
  };

  return (
    // Dropping a file is a shortcut; the "Add file" buttons are the keyboard path.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className={cn(styles["experience"], className)}
      data-stage={stage}
      data-has-image={Boolean(imageSource) || undefined}
      data-dragging={dragging || undefined}
      aria-busy={Boolean(busy)}
      onDragOver={(event) => {
        if (created || busy || !event.dataTransfer.types.includes("Files")) {
          return;
        }
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDrop={onDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf,.md,.txt,text/*"
        hidden
        aria-label="Project file"
        onChange={(event) => {
          if (event.target.files) {
            onFiles(event.target.files);
          }
          event.target.value = "";
        }}
      />
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        {created
          ? "Project saved."
          : draft
            ? "Review your project."
            : "What are you working on?"}
      </h2>
      {dragging && (
        <div className={styles["dropTarget"]}>
          <Upload size={32} aria-hidden />
          <span>Drop your file here</span>
        </div>
      )}
      <div className={styles["work"]}>
        {imageSource && (
          <figure className={styles["material"]}>
            <img
              src={imageSource}
              alt="Project cover"
              className={styles["cover"]}
            />
            {!created && (
              <div className={styles["materialActions"]}>
                <Button
                  variant="ghost"
                  size="content"
                  disabled={Boolean(busy)}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <RotateCcw size={18} aria-hidden />
                  Replace
                </Button>
                <Button
                  variant="ghost"
                  size="content"
                  disabled={Boolean(busy)}
                  onClick={clearMaterial}
                >
                  <Trash2 size={18} aria-hidden />
                  Remove
                </Button>
              </div>
            )}
            {filename && <figcaption>{filename}</figcaption>}
          </figure>
        )}
        <div className={styles["editor"]}>
          {created ? (
            <div className={styles["confirmation"]}>
              <Check size={24} aria-hidden />
              <h3>{created.title}</h3>
              <p role="status">Your private project is ready.</p>
            </div>
          ) : draft ? (
            <div className={styles["fields"]}>
              <label htmlFor="project-draft-name">Project name</label>
              <Textarea
                id="project-draft-name"
                className={styles["name"]}
                value={draft.title}
                rows={2}
                maxLength={500}
                disabled={Boolean(busy)}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
              />
              <label htmlFor="project-draft-description" className="sr-only">
                Description (optional)
              </label>
              <Textarea
                id="project-draft-description"
                className={styles["description"]}
                value={draft.description}
                rows={4}
                maxLength={2000}
                disabled={Boolean(busy)}
                placeholder="Add a description…"
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
              {(draft.sourceUrl || (filename && !imageSource)) && (
                <div className={styles["source"]}>
                  <FileText size={20} aria-hidden />
                  <span>{draft.sourceUrl || filename}</span>
                </div>
              )}
              <p className={styles["reviewNote"]}>
                Review and edit before creating.
              </p>
            </div>
          ) : (
            <div className={styles["inputArea"]}>
              <Textarea
                value={value}
                maxLength={4096}
                onChange={(event) => setValue(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    (event.metaKey || event.ctrlKey)
                  ) {
                    event.preventDefault();
                    void submitText();
                  }
                }}
                aria-label="Describe your work or paste a link"
                placeholder="What are you working on?"
                rows={6}
                disabled={Boolean(busy)}
                autoFocus={autoFocus}
              />
              <p className={styles["inputHint"]}>
                Write a few words, paste a link, or drop a file here.
              </p>
            </div>
          )}
        </div>
      </div>
      <div className={styles["status"]} aria-live="polite">
        {busy ? busy.label : error ? <p role="alert">{error}</p> : null}
      </div>
      <footer className={styles["actions"]}>
        <div className={styles["secondaryActions"]}>
          {draft && !created ? (
            <Button
              variant="ghost"
              size="content"
              disabled={Boolean(busy)}
              onClick={() => {
                setValue(
                  [draft.title, draft.description].filter(Boolean).join("\n"),
                );
                setDraft(null);
                clearMaterial();
              }}
            >
              <ArrowLeft size={18} aria-hidden />
              Back
            </Button>
          ) : !created ? (
            <Button
              type="button"
              variant="ghost"
              size="content"
              disabled={Boolean(busy)}
              aria-label="Attach a file or screenshot"
              title="Image up to 10 MB, PDF up to 3 MB, or text"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={18} aria-hidden />
              Add a file
            </Button>
          ) : null}
          <span className={styles["private"]}>
            <LockKeyhole size={18} aria-hidden />
            Private
          </span>
        </div>
        <div className={styles["primaryActions"]}>
          {!created && (
            <span className={styles["saveNote"]}>
              {draft ? "Not saved yet" : "Review before creating"}
            </span>
          )}
          <Button
            disabled={
              !created &&
              (Boolean(busy) || (draft ? !draft.title.trim() : !value.trim()))
            }
            status={busy ? "pending" : undefined}
            onClick={() => {
              if (created) {
                onCreated?.(created.id);
              } else if (draft) {
                void submitDraft();
              } else {
                void submitText();
              }
            }}
          >
            {busy ? (
              "Loading"
            ) : (
              <>
                {created
                  ? "Open project"
                  : draft
                    ? "Create private project"
                    : "Continue"}
                <ArrowRight size={18} aria-hidden />
              </>
            )}
          </Button>
        </div>
      </footer>
    </div>
  );
}
