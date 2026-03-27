"use client";

import { IconBrandLinkedin, IconCheck, IconUpload } from "@tabler/icons-react";
import type { ChangeEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import type { Builder } from "@/types/accelerator";

interface LinkedInEnrichCardProps {
  builder: Builder;
  onRefresh: () => void;
}

export function LinkedInEnrichCard({
  builder,
  onRefresh,
}: LinkedInEnrichCardProps) {
  const [linkedinUrl, setLinkedinUrl] = useState(
    builder.socialLinks?.linkedin ?? "",
  );
  const [savingUrl, setSavingUrl] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasLinkedinUrl = !!builder.socialLinks?.linkedin;

  const handleSaveUrl = useCallback(async () => {
    if (!linkedinUrl.trim()) {
      return;
    }
    setSavingUrl(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Please sign in first.");
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          socialLinks: {
            ...builder.socialLinks,
            linkedin: linkedinUrl.trim(),
          },
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save LinkedIn URL.");
        return;
      }
      toast.success("LinkedIn URL saved.");
      onRefresh();
    } catch (err) {
      console.error("Failed to operation:", err);
      toast.error("Something went wrong saving LinkedIn URL.");
    } finally {
      setSavingUrl(false);
    }
  }, [linkedinUrl, builder.socialLinks, onRefresh]);

  const handleFileSelect = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) {
        return;
      }

      if (!file.name.endsWith(".zip")) {
        toast.error("Please upload a .zip file from LinkedIn.");
        return;
      }

      setUploading(true);
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in first.");
          return;
        }
        const token = await currentUser.getIdToken();

        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/linkedin/import", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(err.error || "Failed to import LinkedIn data.");
          return;
        }

        setUploadSuccess(true);
        toast.success("LinkedIn data imported successfully.");
        onRefresh();
      } catch (err) {
        console.error("Failed to res:", err);
        toast.error("Something went wrong importing LinkedIn data.");
      } finally {
        setUploading(false);
        // Reset file input
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    },
    [onRefresh],
  );

  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <IconBrandLinkedin size={24} className="text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            LinkedIn Profile
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Enrich your project page with work history, skills, and
            recommendations.
          </p>
        </div>
      </div>

      {/* LinkedIn URL input */}
      {!hasLinkedinUrl && (
        <div className="space-y-2">
          <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            LinkedIn URL
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/your-handle"
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              onClick={() => void handleSaveUrl()}
              disabled={savingUrl || !linkedinUrl.trim()}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
            >
              {savingUrl ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      )}

      {/* Import data section */}
      <div className="space-y-2">
        <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Import LinkedIn Data
        </label>
        <p className="text-[10px] text-muted-foreground/60 leading-relaxed">
          Go to LinkedIn &rarr; Settings &rarr; Get a copy of your data &rarr;
          Download the .zip and upload it below.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".zip"
          onChange={(e) => void handleFileSelect(e)}
          className="hidden"
          id="linkedin-zip-upload"
        />

        {uploadSuccess ? (
          <div className="flex items-center justify-center gap-2 w-full rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-2.5 text-xs font-medium text-green-400">
            <IconCheck size={16} />
            Data imported successfully
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center justify-center gap-2 w-full rounded-lg border border-border px-4 py-2.5 text-xs font-medium text-foreground hover:bg-muted/50 transition-all disabled:opacity-50"
          >
            <IconUpload size={14} />
            {uploading ? "Uploading..." : "Upload LinkedIn .zip"}
          </button>
        )}
      </div>

      <p className="text-[10px] text-muted-foreground/60 text-center">
        Your LinkedIn data is processed locally. We only store the structured
        profile.
      </p>
    </div>
  );
}
