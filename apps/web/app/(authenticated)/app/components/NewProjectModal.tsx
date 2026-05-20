"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui-next";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function NewProjectModal({
  open,
  onClose,
  onCreated,
}: NewProjectModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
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
      setTitle("");
      setDescription("");
      setRepoUrl("");
      setLiveUrl("");
      onClose();
      onCreated();
    } catch {
      toast.error("Could not create project");
    } finally {
      setCreating(false);
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <button
        type="button"
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close modal"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-glass-border bg-glass-fill-strong p-6 shadow-2xl backdrop-blur-surface">
        <h2 className="text-[18px] font-semibold text-foreground">
          New project
        </h2>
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
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void handleCreate()}
            disabled={creating}
          >
            {creating ? "Creating..." : "Create"}
          </Button>
        </div>
      </div>
    </div>
  );
}
