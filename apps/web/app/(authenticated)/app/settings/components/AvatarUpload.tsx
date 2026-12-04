"use client";

import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import s from "./Settings.module.css";
import { SettingsInlineAction } from "./SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { cn } from "@/lib/utils";
import { initials } from "@/profile/modelShared";
import { storage } from "@/services/firebase";
import { logger } from "@/utils/logger";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface AvatarUploadProps {
  userId: string;
  /** Their name, for the initials on the face when there is no picture. */
  name: string;
  currentAvatarUrl: string;
  onUploadComplete: (url: string) => void;
}

export function AvatarUpload({
  userId,
  name,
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

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      say({
        look: "toast",
        tone: "failed",
        text: "Please select a JPG, PNG, or WebP image.",
        irreversible: true,
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      say({
        look: "toast",
        tone: "failed",
        text: "Image must be under 2MB.",
        irreversible: true,
      });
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
      say({
        look: "toast",
        tone: "failed",
        text: "Unable to upload. Please try again.",
        irreversible: true,
      });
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
          say({
            look: "toast",
            tone: "failed",
            text: "Upload failed. Please try again.",
            irreversible: true,
          });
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
              say({
                look: "toast",
                tone: "done",
                text: "Picture uploaded. Save to apply it.",
                irreversible: true,
              });
            } catch (err) {
              logger.error("Failed to get download URL:", err);
              say({
                look: "toast",
                tone: "failed",
                text: "Upload failed. Please try again.",
                irreversible: true,
              });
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
      say({
        look: "toast",
        tone: "failed",
        text: "Upload failed. Please try again.",
        irreversible: true,
      });
      setUploading(false);
      setPreviewUrl(null);
    }
  };

  return (
    <div className={s["picture"]} aria-busy={uploading}>
      <p className={s["fieldLabel"]}>Picture</p>
      <div className={s["pictureBody"]}>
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
          variant="surface"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          aria-label="Change picture"
          className={cn("focus-blue", s["faceButton"])}
        >
          {/* Their initials sit under the picture, so a missing or slow picture
            still shows a face. */}
          <Face
            size={56}
            person={{
              name,
              initials: initials(name) || "?",
              photo: displayUrl || null,
            }}
          />
          {uploading ? (
            <span
              className={s["faceProgress"]}
              role="status"
              aria-live="polite"
            >
              {progress}%
            </span>
          ) : null}
        </Button>

        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <SettingsInlineAction
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? "Uploading…" : "Upload new picture"}
          </SettingsInlineAction>
          <p className={s["note"]}>JPG, PNG or WebP, up to 2 MB.</p>
        </div>
      </div>
    </div>
  );
}
