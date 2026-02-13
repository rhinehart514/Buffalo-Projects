/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-misused-promises, curly */
"use client";

import gsap from "gsap";
import React, { useRef, useState } from "react";

import type { Quest } from "@/types/accelerator";

interface QuestCardProps {
  quest: Quest;
  disabled: boolean;
  onComplete: (questId: string, artifactUrl?: string) => void;
}

export default function QuestCard({ quest, disabled, onComplete }: QuestCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [uploading, setUploading] = useState(false);
  const [artifactUrl, setArtifactUrl] = useState(quest.artifactUrl ?? "");

  function handleCheck() {
    if (disabled || quest.completed) return;
    if (cardRef.current) {
      gsap.to(cardRef.current, {
        backgroundColor: "rgba(59, 130, 246, 0.05)",
        duration: 0.3,
        yoyo: true,
        repeat: 1,
      });
    }
    onComplete(quest.id, artifactUrl || undefined);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/submissions/upload", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setArtifactUrl(data.url);
      }
    } catch {
      // silent fail
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      ref={cardRef}
      className={`border border-white/5 p-4 transition-colors ${
        quest.completed ? "bg-white/[0.02]" : "bg-transparent"
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={handleCheck}
          disabled={disabled || quest.completed}
          className={`
            w-5 h-5 border shrink-0 mt-0.5 flex items-center justify-center transition-colors
            ${quest.completed
              ? "bg-blue-500 border-blue-500"
              : disabled
              ? "border-white/10 cursor-not-allowed"
              : "border-white/20 hover:border-blue-500 cursor-pointer"
            }
          `}
        >
          {quest.completed && (
            <svg className="w-3 h-3 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <h3
            className={`font-mono text-sm ${
              quest.completed ? "text-white/40 line-through" : "text-white/90"
            }`}
          >
            {quest.title}
          </h3>
          <p className="text-white/40 text-xs mt-1 leading-relaxed">
            {quest.description}
          </p>

          {/* Artifact upload — only show if not completed */}
          {!quest.completed && !disabled && (
            <div className="mt-3 flex items-center gap-2">
              {artifactUrl ? (
                <span className="text-xs font-mono text-blue-500 truncate max-w-[200px]">
                  ✓ artifact attached
                </span>
              ) : (
                <>
                  <label className="text-xs font-mono text-white/30 hover:text-blue-500 cursor-pointer transition-colors">
                    {uploading ? "uploading..." : "+ attach artifact"}
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleFileUpload}
                      disabled={uploading}
                    />
                  </label>
                </>
              )}
            </div>
          )}

          {quest.completedAt && (
            <p className="text-[10px] font-mono text-white/20 mt-2">
              completed {new Date(quest.completedAt).toLocaleDateString()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
