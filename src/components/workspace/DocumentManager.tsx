import { motion } from "framer-motion";
import {
  Image as ImageIcon,
  Trash2,
  Upload,
  Video,
  FileText,
  ExternalLink,
  FolderOpen,
} from "lucide-react";
import { nanoid } from "nanoid";
import NextImage from "next/image";
import type { ChangeEvent, DragEvent } from "react";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui-next";
import { isFirebaseConfigured } from "@/services/firebase";
import { authService } from "@/services/firebaseAuth";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import type { ProjectDocument, ProjectDocumentKind } from "@/types";

interface DocumentManagerProps {
  documents: ProjectDocument[];
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  workspaceCode: string;
}

const ACCEPTED_TYPES: Record<
  "image" | "video" | "pdf",
  { mime: string[]; maxBytes: number; label: string }
> = {
  image: {
    mime: ["image/jpeg", "image/png", "image/gif", "image/webp"],
    maxBytes: 10 * 1024 * 1024,
    label: "Images (JPG, PNG, GIF, WEBP) ≤ 10MB",
  },
  video: {
    mime: ["video/mp4", "video/webm"],
    maxBytes: 50 * 1024 * 1024,
    label: "Videos (MP4, WEBM) ≤ 50MB",
  },
  pdf: {
    mime: ["application/pdf"],
    maxBytes: 5 * 1024 * 1024,
    label: "PDF documents ≤ 5MB",
  },
};

const ACCEPT_ATTR = Object.values(ACCEPTED_TYPES)
  .flatMap((item) => item.mime)
  .join(",");

const readableSize = (size: number) => {
  const units = ["B", "KB", "MB", "GB"];
  let index = 0;
  let value = size;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value.toFixed(1)} ${units[index]}`;
};

type UploadQueueItem = {
  id: string;
  name: string;
  progress: number;
  status: "uploading" | "processing" | "completed" | "error";
  error?: string;
};

export function DocumentManager({
  documents,
  onDocumentsChange,
  workspaceCode,
}: DocumentManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [queue, setQueue] = useState<Record<string, UploadQueueItem>>({});

  const triggerFileDialog = () => {
    fileInputRef.current?.click();
  };

  const updateQueue = useCallback(
    (id: string, update: Partial<UploadQueueItem>) => {
      setQueue((prev) => ({
        ...prev,
        [id]: {
          ...(prev[id] ?? {
            id,
            name: "",
            progress: 0,
            status: "uploading" as const,
          }),
          ...update,
        },
      }));
    },
    [],
  );

  const removeFromQueue = useCallback((id: string) => {
    setQueue((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const determineKind = useCallback(
    (file: File): ProjectDocumentKind | "unsupported" => {
      const mime = file.type.toLowerCase();
      if (ACCEPTED_TYPES.image.mime.includes(mime)) {
        return "image";
      }
      if (ACCEPTED_TYPES.video.mime.includes(mime)) {
        return "video";
      }
      if (ACCEPTED_TYPES.pdf.mime.includes(mime)) {
        return "pdf";
      }
      const extension = file.name.split(".").pop()?.toLowerCase();
      if (!extension) {
        return "unsupported";
      }
      if (["jpg", "jpeg", "png", "gif", "webp"].includes(extension)) {
        return "image";
      }
      if (["mp4", "webm"].includes(extension)) {
        return "video";
      }
      if (extension === "pdf") {
        return "pdf";
      }
      return "unsupported";
    },
    [],
  );

  const validateFile = useCallback(
    (file: File) => {
      const kind = determineKind(file);
      if (kind === "unsupported") {
        return {
          valid: false,
          message:
            "Unsupported file type. Upload images, videos, or PDFs only.",
        };
      }

      const rules =
        kind === "image"
          ? ACCEPTED_TYPES.image
          : kind === "video"
            ? ACCEPTED_TYPES.video
            : ACCEPTED_TYPES.pdf;

      if (file.size > rules.maxBytes) {
        return {
          valid: false,
          message: `${file.name} exceeds the size limit (${readableSize(rules.maxBytes)}).`,
        };
      }

      return { valid: true, kind } as const;
    },
    [determineKind],
  );

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () =>
        reject(reader.error ?? new Error("File read error"));
      reader.readAsDataURL(file);
    });

  const processFileUpload = useCallback(
    async (file: File) => {
      const validation = validateFile(file);
      if (!validation.valid) {
        toast.error(validation.message);
        return;
      }

      const uploadId = nanoid();
      updateQueue(uploadId, {
        id: uploadId,
        name: file.name,
        progress: 0,
        status: "uploading",
      });

      try {
        let document: ProjectDocument;

        if (isFirebaseConfigured && authService.isAuthenticated()) {
          document = await firebaseDatabase.uploadDocument(
            workspaceCode,
            file,
            {
              onProgress: (progress) => {
                updateQueue(uploadId, { progress });
              },
            },
          );
          updateQueue(uploadId, { status: "processing", progress: 100 });
        } else {
          const base64 = await readFileAsBase64(file);
          document = {
            id: nanoid(),
            name: file.name,
            type: validation.kind,
            size: file.size,
            uploadedAt: new Date().toISOString(),
            content: validation.kind === "pdf" ? base64 : undefined,
            previewUrl: validation.kind === "image" ? base64 : undefined,
          } as ProjectDocument;
          updateQueue(uploadId, { status: "completed", progress: 100 });
        }

        onDocumentsChange([...documents, document]);
        toast.success(`${file.name} added to workspace.`);
        removeFromQueue(uploadId);
      } catch (error) {
        console.error("Upload failed", error);
        updateQueue(uploadId, {
          status: "error",
          error: "Upload failed",
          progress: 0,
        });
        toast.error(`Unable to upload ${file.name}.`);
        setTimeout(() => removeFromQueue(uploadId), 4000);
      }
    },
    [
      documents,
      onDocumentsChange,
      removeFromQueue,
      updateQueue,
      validateFile,
      workspaceCode,
    ],
  );

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      if (fileArray.length === 0) {
        return;
      }

      await fileArray.reduce<Promise<void>>(async (chain, file) => {
        await chain;
        await processFileUpload(file);
      }, Promise.resolve());
    },
    [processFileUpload],
  );

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) {
      return;
    }
    void handleFiles(files);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      void handleFiles(event.dataTransfer.files);
      event.dataTransfer.clearData();
    }
  };

  const handlePreview = (document: ProjectDocument) => {
    if (document.storagePath) {
      window.open(document.storagePath, "_blank");
      return;
    }

    if (document.previewUrl || document.content) {
      const source = document.previewUrl || document.content;
      if (!source) {
        toast.info("Preview unavailable. Sync to cloud to generate previews.");
        return;
      }

      // Create HTML content based on document type
      let htmlContent = "";
      if (document.type === "video") {
        htmlContent = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <title>${document.name}</title>
              <style>
                body { margin: 0; padding: 0; background: #000; }
                video { width: 100vw; height: 100vh; object-fit: contain; }
              </style>
            </head>
            <body>
              <video src="${source}" controls autoplay></video>
            </body>
          </html>
        `;
      } else if (document.type === "image") {
        htmlContent = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <title>${document.name}</title>
              <style>
                body { margin: 0; padding: 0; background: #000; display: flex; align-items: center; justify-content: center; }
                img { max-width: 100vw; max-height: 100vh; object-fit: contain; }
              </style>
            </head>
            <body>
              <img src="${source}" alt="${document.name}" />
            </body>
          </html>
        `;
      } else {
        htmlContent = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <title>${document.name}</title>
              <style>
                body { margin: 0; padding: 0; }
                iframe { width: 100vw; height: 100vh; border: none; }
              </style>
            </head>
            <body>
              <iframe src="${source}" title="${document.name}"></iframe>
            </body>
          </html>
        `;
      }

      // Use Blob URL instead of deprecated document.write()
      const blob = new Blob([htmlContent], { type: "text/html" });
      const blobUrl = URL.createObjectURL(blob);
      const newTab = window.open(blobUrl, "_blank");

      // Clean up blob URL after tab loads or timeout
      if (newTab) {
        const handleLoad = () => {
          URL.revokeObjectURL(blobUrl);
          newTab.removeEventListener("load", handleLoad);
        };

        newTab.addEventListener("load", handleLoad);

        // Fallback: clean up after 5 seconds if load event doesn't fire
        setTimeout(() => {
          URL.revokeObjectURL(blobUrl);
          newTab.removeEventListener("load", handleLoad);
        }, 5000);
      } else {
        // Tab failed to open, clean up immediately
        URL.revokeObjectURL(blobUrl);
      }
    } else {
      toast.info("Upload complete. Sync to cloud to generate previews.");
    }
  };

  const handleDelete = async (document: ProjectDocument) => {
    try {
      onDocumentsChange(documents.filter((doc) => doc.id !== document.id));
      if (isFirebaseConfigured && authService.isAuthenticated()) {
        await firebaseDatabase.deleteDocument(workspaceCode, document);
      }
      toast.success(`${document.name} removed.`);
    } catch (error) {
      console.error("Failed to delete document", error);
      toast.error("Could not delete document right now.");
    }
  };

  const renderDocumentIcon = (doc: ProjectDocument) => {
    if (doc.type === "image") {
      return <ImageIcon className="h-5 w-5 text-primary" />;
    }
    if (doc.type === "video") {
      return <Video className="h-5 w-5 text-primary" />;
    }
    if (doc.type === "pdf") {
      return <FileText className="h-5 w-5 text-primary" />;
    }
    return <FileText className="h-5 w-5 text-primary" />;
  };

  const dropzoneHint = useMemo(() => {
    return Object.values(ACCEPTED_TYPES)
      .map((item) => item.label)
      .join(" • ");
  }, []);

  return (
    <Card variant="light" className="border-white/10 bg-white/5">
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <CardTitle className="text-lg text-foreground">
          Evidence uploads
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="rounded-full border-white/20 text-xs text-muted-foreground"
          >
            {documents.length} file{documents.length === 1 ? "" : "s"}
          </Badge>
          <Button
            size="sm"
            onClick={triggerFileDialog}
            className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
          >
            <Upload className="mr-2 h-4 w-4" />
            Upload
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            multiple
            onChange={handleFileSelection}
            accept={ACCEPT_ATTR}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={`rounded-2xl border border-dashed border-white/10 p-6 text-center transition ${
            dragActive ? "border-primary/60 bg-primary/10" : "bg-white/5"
          }`}
        >
          <p className="font-medium text-foreground">
            Drag and drop files here
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{dropzoneHint}</p>
        </div>

        {Object.values(queue).length > 0 ? (
          <div className="space-y-2">
            {Object.values(queue).map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-white/5 p-3"
              >
                <div className="flex items-center justify-between text-sm text-foreground">
                  <span>{item.name}</span>
                  <span>
                    {item.status === "error" ? "Error" : `${item.progress}%`}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all ${item.status === "error" ? "bg-red-500/70" : "bg-primary"}`}
                    style={{ width: `${Math.max(item.progress, 5)}%` }}
                  />
                </div>
                {item.error ? (
                  <p className="mt-2 text-xs text-red-300">{item.error}</p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {documents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
              className="mb-4"
            >
              <FolderOpen className="mx-auto h-10 w-10 text-primary/70" />
            </motion.div>
            <p className="text-base font-medium text-foreground">
              Build your evidence library
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Add screenshots, customer interviews, metrics, or pilot results to
              validate your ideas
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((document) => (
              <div
                key={document.id}
                className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-1 items-start gap-3">
                  <span className="mt-1 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-primary/10">
                    {document.type === "image" && document.previewUrl ? (
                      <NextImage
                        src={document.previewUrl}
                        alt={document.name}
                        width={40}
                        height={40}
                        className="h-full w-full rounded-full object-cover"
                        sizes="40px"
                      />
                    ) : document.type === "video" ? (
                      <Video className="h-5 w-5 text-primary" />
                    ) : (
                      renderDocumentIcon(document)
                    )}
                  </span>
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-foreground">
                      {document.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {readableSize(document.size)} · Uploaded{" "}
                      {new Date(document.uploadedAt).toLocaleDateString()}
                    </p>
                    {document.linkedFields &&
                    document.linkedFields.length > 0 ? (
                      <p className="mt-1 text-xs text-primary">
                        Linked to {document.linkedFields.length} canvas block
                        {document.linkedFields.length === 1 ? "" : "s"}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full px-3 text-xs"
                    onClick={() => handlePreview(document)}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Preview
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full px-3 text-xs text-red-400 hover:text-red-300"
                    onClick={() => {
                      void handleDelete(document);
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default DocumentManager;
