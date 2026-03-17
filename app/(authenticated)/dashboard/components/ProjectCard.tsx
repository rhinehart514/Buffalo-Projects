"use client";

import Link from "next/link";
import { useState } from "react";

import type { Builder } from "@/types/accelerator";

interface ProjectCardProps {
  builder: Builder;
  onCreateWorkspace: () => Promise<void>;
}

export function ProjectCard({ builder, onCreateWorkspace }: ProjectCardProps) {
  const [creating, setCreating] = useState(false);

  const hasWorkspace = Boolean(builder.workspaceCode);

  const handleCreate = async () => {
    setCreating(true);
    try {
      await onCreateWorkspace();
    } finally {
      setCreating(false);
    }
  };

  if (!hasWorkspace) {
    return (
      <div className="rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] p-6 text-center">
        <p className="text-sm text-white/40 mb-4">
          You haven&apos;t started your project yet.
        </p>
        <button
          onClick={() => void handleCreate()}
          disabled={creating}
          className="rounded-full bg-blue-500 px-6 py-2.5 text-sm font-medium text-white hover:brightness-110 transition-all disabled:opacity-50"
        >
          {creating ? "Creating..." : "Start your project"}
        </button>
      </div>
    );
  }

  return (
    <Link
      href={`/edit/${builder.workspaceCode}`}
      className="group block rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-lg font-semibold text-white group-hover:text-blue-400 transition-colors">
            {builder.projectTitle || "Untitled Project"}
          </p>
          {builder.projectDescription && (
            <p className="mt-1 text-sm text-white/40 line-clamp-2">
              {builder.projectDescription}
            </p>
          )}
        </div>
        <span className="text-white/20 group-hover:text-blue-400/60 transition-colors ml-4">
          →
        </span>
      </div>

      {builder.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {builder.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 text-[10px] text-white/40"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
}
