"use client";

import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Camera } from "@/icons";
import fi from "@/profile/Instrument.module.css";
import { storage } from "@/services/firebase";
import { logger } from "@/utils/logger";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface AvatarUploadProps {
  userId: string;
  currentAvatarUrl: string;
  onUploadComplete: (url: string) => void;
}

export function AvatarUpload({
  userId,
  currentAvatarUrl,
  onUploadComplete,
}: AvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const displayUrl = previewUrl || currentAvatarUrl;
  const [failedUrl, setFailedUrl] = useState<string>();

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
      toast.error("Image must be under 2MB.");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    uploadAvatar(file);
  };

  const uploadAvatar = (file: File) => {
    if (!storage || !userId) {
      toast.error("Unable to upload. Please try again.");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const storagePath = `profile_images/${userId}/avatar`;
      const storageRef = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
      });

      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const pct = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
          );
          setProgress(pct);
        },
        (error) => {
          logger.error("Avatar upload error:", error);
          toast.error("Upload failed. Please try again.");
          setUploading(false);
          setPreviewUrl(null);
        },
        () => {
          void (async () => {
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              onUploadComplete(downloadUrl);
              if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
              }
              setPreviewUrl(null);
              toast.success("Picture uploaded. Save to apply it.");
            } catch (err) {
              logger.error("Failed to get download URL:", err);
              toast.error("Upload failed. Please try again.");
              if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
              }
              setPreviewUrl(null);
            } finally {
              setUploading(false);
              setProgress(0);
            }
          })();
        },
      );
    } catch (err) {
      logger.error("Avatar upload error:", err);
      toast.error("Upload failed. Please try again.");
      setUploading(false);
      setPreviewUrl(null);
    }
  };

  return (
    <div
      className="flex flex-wrap items-center gap-4 font-sans"
      aria-busy={uploading}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
        aria-label="Picture file"
      />

      <Button
        type="button"
        variant="ghost"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        status={uploading ? "pending" : undefined}
        className="focus-blue group relative size-20 shrink-0 overflow-hidden rounded-full border-2 border-border bg-background p-0 hover:border-border-hover hover:bg-background disabled:cursor-not-allowed"
        aria-label="Change picture"
      >
        {displayUrl && failedUrl !== displayUrl ? (
          <img
            src={displayUrl}
            onError={() => setFailedUrl(displayUrl)}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted/45">
            <Camera
              className="size-6 text-foreground-secondary"
              strokeWidth={1.5}
            />
          </div>
        )}

        {!uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70 opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="size-5 text-foreground" strokeWidth={1.5} />
          </div>
        )}

        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/75">
            <div className="text-center">
              <div
                className={`text-foreground ${fi["setName"]}`}
                role="status"
                aria-live="polite"
              >
                {progress}%
              </div>
            </div>
          </div>
        )}
      </Button>

      <div className="min-w-0 flex-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={`min-h-8 px-1 py-0 hover:bg-transparent pointer-coarse:min-h-11 ${fi["setAction"]}`}
        >
          {uploading ? "Uploading..." : "Upload new picture"}
        </Button>
        <p className={`mt-1 text-foreground-secondary ${fi["setNote"]}`}>
          JPG, PNG, or WebP. Max 2MB.
        </p>
      </div>
    </div>
  );
}
