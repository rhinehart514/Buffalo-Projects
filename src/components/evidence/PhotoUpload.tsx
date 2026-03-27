"use client";

import imageCompression from "browser-image-compression";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

import { mediaUploadService } from "@/services/mediaUploadService";

interface PhotoUploadProps {
  workspaceCode: string;
  existingPhotos: string[];
  maxPhotos?: number;
  onPhotosChange: (photos: string[]) => void;
}

export function PhotoUpload({
  workspaceCode,
  existingPhotos,
  maxPhotos = 5,
  onPhotosChange,
}: PhotoUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (existingPhotos.length + acceptedFiles.length > maxPhotos) {
        toast.error(`Maximum ${maxPhotos} photos allowed`);
        return;
      }

      setUploading(true);
      setProgress(0);

      const newUrls: string[] = [];

      for (let i = 0; i < acceptedFiles.length; i++) {
        const file = acceptedFiles[i]!;
        try {
          // Client-side compression
          const compressed = await imageCompression(file, {
            maxSizeMB: 1,
            maxWidthOrHeight: 1920,
            useWebWorker: true,
          });

          // Upload via existing media service
          const url = await mediaUploadService.uploadProjectImage(
            workspaceCode,
            compressed,
            [...existingPhotos, ...newUrls],
            {
              onProgress: (p) =>
                setProgress(
                  Math.round(((i + p / 100) / acceptedFiles.length) * 100),
                ),
            },
          );
          newUrls.push(url);
        } catch (err) {
          console.error("Failed to mediaUploadService:", err);
          toast.error(`Failed to upload ${file.name}`);
        }
      }

      if (newUrls.length > 0) {
        onPhotosChange([...existingPhotos, ...newUrls]);
      }

      setUploading(false);
      setProgress(0);
    },
    [existingPhotos, maxPhotos, onPhotosChange, workspaceCode],
  );

  const removePhoto = (url: string) => {
    onPhotosChange(existingPhotos.filter((p) => p !== url));
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => void onDrop(files),
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp", ".gif"] },
    maxSize: 5 * 1024 * 1024,
    disabled: uploading || existingPhotos.length >= maxPhotos,
  });

  return (
    <div className="space-y-3">
      {/* Photo grid */}
      {existingPhotos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {existingPhotos.map((url) => (
            <div key={url} className="relative group aspect-square">
              <img
                src={url}
                alt="Evidence photo"
                className="w-full h-full object-cover rounded-lg border border-border"
              />
              <button
                type="button"
                onClick={() => removePhoto(url)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-background/80 border border-border text-muted-foreground hover:text-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-xs"
              >
                x
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Drop zone */}
      {existingPhotos.length < maxPhotos && (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${
            isDragActive
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50"
          } ${uploading ? "opacity-50 pointer-events-none" : ""}`}
        >
          <input {...getInputProps()} capture="environment" />
          {uploading ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Uploading... {progress}%
              </p>
              <div className="w-full bg-input rounded-full h-1.5">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {isDragActive
                ? "Drop photos here"
                : "Drag photos or tap to upload"}
            </p>
          )}
        </div>
      )}

      <p className="text-[10px] text-foreground/30">
        {existingPhotos.length}/{maxPhotos} photos · JPG, PNG, WebP · Max 5MB
        each
      </p>
    </div>
  );
}
