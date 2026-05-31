"use client";

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";

import {
  LiveWorkPreview,
  ParsingDots,
  type OwnershipIntent,
} from "./JoinShared";

import {
  AuthAlert,
  AuthHeader,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { Button, MaterialLayer, Textarea } from "@/components/ui-next";
import {
  AlertCircle,
  File as FileIcon,
  Folder,
  Loader2,
  Upload,
} from "@/icons";
import {
  readDataTransfer,
  readFileList,
  type DroppedTextResult,
} from "@/lib/readDroppedFiles";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { logger } from "@/utils/logger";

// Binary types Gemini reads on the server (/api/artifacts/extract). Text files
// stay on the instant, free local-read path; these get real extraction.
const EXTRACTABLE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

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

function inputSignal(value: string, hasExtractedArtifact: boolean) {
  const normalized = value.trim().toLowerCase();
  if (hasExtractedArtifact) {
    return {
      label: "File read",
      detail: "Review the extracted work before continuing.",
    };
  }
  if (/github\.com\/[^/\s]+\/[^/\s]+/.test(normalized)) {
    return {
      label: "GitHub repo",
      detail: "We will start with the repo and keep GitHub optional.",
    };
  }
  if (/linkedin\.com\//.test(normalized)) {
    return {
      label: "LinkedIn",
      detail: "We will use this as identity context, not a gate.",
    };
  }
  if (/https?:\/\/|www\./.test(normalized)) {
    return {
      label: "Live link",
      detail: "We will treat this as shipped work to inspect.",
    };
  }
  if (/\b(resume|résumé|cv|portfolio|readme|pdf|doc)\b/.test(normalized)) {
    return {
      label: "Document",
      detail: "We will shape the document into a work object.",
    };
  }
  if (normalized.length > 20) {
    return {
      label: "Description",
      detail: "Plain descriptions work. You can connect sources later.",
    };
  }
  return {
    label: "Waiting for work",
    detail: "Paste a repo, link, document, resume, or description.",
  };
}

export function JoinProjectInputStep({
  onArtifact,
  onBack,
}: {
  onArtifact: (
    artifact: ParsedArtifact,
    raw: string,
    ownershipIntent: OwnershipIntent,
  ) => void;
  onBack?: () => void;
}) {
  const [value, setValue] = useState("");
  const [ownershipIntent, setOwnershipIntent] =
    useState<OwnershipIntent>("owned");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  // When a PDF/image is extracted by Gemini, hold the rich work source so Continue
  // uses it directly (links, category) instead of re-parsing the summary text.
  const [extractedArtifact, setExtractedArtifact] =
    useState<ParsedArtifact | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Seed from the landing hero's inline starter (paste-to-start), then focus.
  useEffect(() => {
    const draft = window.sessionStorage.getItem("bp:join-draft");
    if (draft) {
      window.sessionStorage.removeItem("bp:join-draft");
      setValue(draft);
    }
    textareaRef.current?.focus();
  }, []);

  // `webkitdirectory` isn't in React's input typings — set it imperatively.
  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const applyRead = (result: DroppedTextResult) => {
    if (!result.text) {
      setUploadNote(
        result.skipped.length > 0
          ? `Couldn't read text from ${result.skipped.slice(0, 3).join(", ")}. Paste a link instead.`
          : "No readable text found in that file.",
      );
      return;
    }
    setValue(result.text);
    setParseError(null);
    const parts: string[] = [];
    parts.push(
      `Read ${result.included.length} file${result.included.length === 1 ? "" : "s"}`,
    );
    if (result.skipped.length > 0) {
      parts.push(`skipped ${result.skipped.slice(0, 3).join(", ")}`);
    }
    if (result.truncated) {
      parts.push("trimmed to fit");
    }
    setUploadNote(parts.join(" · "));
    textareaRef.current?.focus();
  };

  // PDF / image → real Gemini extraction on the server.
  const runExtraction = async (file: File) => {
    setExtracting(true);
    setParseError(null);
    setUploadNote(null);
    setExtractedArtifact(null);
    try {
      const data = await fileToBase64(file);
      const res = await fetch("/api/artifacts/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data,
          mimeType: file.type,
          filename: file.name,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setParseError(
          d.error ??
            "Couldn't read that file. Paste a link or describe your work.",
        );
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      setExtractedArtifact(artifact);
      const summary = [
        artifact.title,
        artifact.description,
        ...(artifact.evidenceLinks ?? []),
      ]
        .filter(Boolean)
        .join("\n");
      setValue(summary);
      setUploadNote(`Read from ${file.name} — review, then continue.`);
      textareaRef.current?.focus();
    } catch (err) {
      logger.error("File extraction failed:", err);
      setParseError(
        "Couldn't read that file. Paste a link or describe your work.",
      );
    } finally {
      setExtracting(false);
    }
  };

  // Route a chosen set of files: a PDF/image gets Gemini extraction; anything
  // else (text, code, a folder) reads locally into the textarea.
  const ingestFileList = async (list: FileList) => {
    const extractable = Array.from(list).find((f) =>
      EXTRACTABLE_TYPES.has(f.type),
    );
    if (extractable) {
      await runExtraction(extractable);
      return;
    }
    applyRead(await readFileList(list));
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dt = e.dataTransfer;
    if (!dt) {
      return;
    }
    const extractable = Array.from(dt.files).find((f) =>
      EXTRACTABLE_TYPES.has(f.type),
    );
    if (extractable) {
      await runExtraction(extractable);
      return;
    }
    try {
      applyRead(await readDataTransfer(dt));
    } catch (err) {
      logger.error("Reading dropped files failed:", err);
      setUploadNote("Couldn't read those files. Paste a link instead.");
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = value.trim();

    // A Gemini-extracted work source carries richer structure (links, category)
    // than re-parsing the summary text would — use it directly.
    if (extractedArtifact) {
      onArtifact(
        extractedArtifact,
        trimmed || extractedArtifact.title,
        ownershipIntent,
      );
      return;
    }

    if (!trimmed) {
      return;
    }

    setParseError(null);
    setParsing(true);

    try {
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error: string };
        setParseError(data.error ?? "Could not parse. Try a different format.");
        return;
      }

      const data = (await res.json()) as { artifact: ParsedArtifact };
      onArtifact(data.artifact, trimmed, ownershipIntent);
    } catch (err) {
      logger.error("Artifact parse failed:", err);
      setParseError("Network error. Check your connection and try again.");
    } finally {
      setParsing(false);
    }
  };
  const signal = inputSignal(value, Boolean(extractedArtifact));

  return (
    <div className="grid gap-6 md:grid-cols-2 md:items-stretch md:gap-8">
      {/* Left: the input */}
      <div className="flex flex-col gap-5">
        <AuthHeader
          eyebrow="Step 1 of 2 · Show your work"
          title="What did you build?"
          description="Paste a repo, link, or doc — describe what you shipped, or drop in a résumé (PDF), a README, files, or a whole folder. We read it and shape it into a work record you can inspect, publish, and send."
          className="mb-0"
        />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-3"
        >
          {/* Hidden upload inputs (file + folder) */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.json,text/*,application/pdf,image/*"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const list = e.target.files;
              if (list && list.length > 0) {
                void ingestFileList(list);
              }
              e.target.value = "";
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              if (e.target.files) {
                void readFileList(e.target.files).then(applyRead);
              }
              e.target.value = "";
            }}
          />

          <MaterialLayer
            tone="strong"
            className="flex flex-col gap-3 rounded-shell p-3"
          >
            {/* Drop target wraps the textarea */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragging(false);
              }}
              onDrop={(e) => void handleDrop(e)}
              className={
                dragging
                  ? "relative rounded-input ring-2 ring-success/40"
                  : "relative rounded-input"
              }
            >
              <Textarea
                ref={textareaRef}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  // Manual edits supersede the extracted work source and fall
                  // back to parsing exactly what the builder typed.
                  if (extractedArtifact) {
                    setExtractedArtifact(null);
                  }
                }}
                placeholder="paste a link, describe what you shipped, or drop a resume / file / folder..."
                disabled={parsing || extracting}
                rows={4}
                className="min-h-[120px] border-glass-border bg-background/45 text-[14px] focus-visible:border-success focus-visible:ring-success/30 disabled:opacity-60"
              />
              {dragging && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 rounded-input bg-card/95 text-center">
                  <Upload
                    className="size-5 text-success"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <p className="text-[13px] font-medium text-foreground">
                    Drop a resume or doc to read it, or files/folder
                  </p>
                  <p className="text-[12px] text-foreground-secondary">
                    PDFs and images are read by AI; text reads locally.
                  </p>
                </div>
              )}
              {extracting && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 rounded-input bg-card/95 text-center">
                  <Loader2
                    className="size-5 animate-spin text-success"
                    aria-hidden="true"
                  />
                  <p className="text-[13px] font-medium text-foreground">
                    Reading your file...
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-glass-border bg-background/35 px-3 py-2">
              <div>
                <p className="text-[12px] font-medium text-foreground">
                  {signal.label}
                </p>
                <p className="text-[11px] text-foreground-secondary">
                  {signal.detail}
                </p>
              </div>
              <span className="size-1.5 rounded-full bg-success" />
            </div>

            {/* Upload affordances */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<FileIcon className="size-3.5" strokeWidth={1.6} />}
                onClick={() => fileInputRef.current?.click()}
                disabled={parsing || extracting}
              >
                Upload resume / files
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Folder className="size-3.5" strokeWidth={1.6} />}
                onClick={() => folderInputRef.current?.click()}
                disabled={parsing || extracting}
              >
                Upload folder
              </Button>
              {uploadNote && (
                <span className="font-mono text-[12px] text-foreground-secondary">
                  {uploadNote}
                </span>
              )}
            </div>
          </MaterialLayer>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={ownershipIntent === "owned" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setOwnershipIntent("owned")}
              aria-pressed={ownershipIntent === "owned"}
            >
              My project
            </Button>
            <Button
              type="button"
              variant={
                ownershipIntent === "contributed" ? "primary" : "secondary"
              }
              size="sm"
              onClick={() => setOwnershipIntent("contributed")}
              aria-pressed={ownershipIntent === "contributed"}
            >
              I contributed
            </Button>
          </div>

          {parseError && (
            <AuthAlert className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 size-3.5 shrink-0 text-destructive"
                strokeWidth={1.5}
              />
              <p>{parseError}</p>
            </AuthAlert>
          )}

          <AuthSubmitButton
            aria-label={parsing ? "Parsing project" : "Continue"}
            disabled={
              (!value.trim() && !extractedArtifact) || parsing || extracting
            }
            isLoading={parsing}
            loadingLabel={<ParsingDots />}
          >
            Continue
          </AuthSubmitButton>

          {onBack && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="self-start px-0 text-[12px] hover:bg-transparent"
            >
              ← Back
            </Button>
          )}
        </form>

        <p className="text-[12px] text-foreground-secondary">
          No repo, GitHub, or payment required.
        </p>
      </div>

      {/* Right: the page taking shape as you type */}
      <LiveWorkPreview input={value} />
    </div>
  );
}
