"use client";

import { useState } from "react";

import { PhotoUpload } from "./PhotoUpload";

interface EvidenceComposerProps {
  workspaceCode: string;
  evidenceLinks: string[];
  photos: string[];
  onLinksChange: (links: string[]) => void;
  onPhotosChange: (photos: string[]) => void;
  maxLinks?: number;
  maxPhotos?: number;
}

type Tab = "photos" | "links";

export function EvidenceComposer({
  workspaceCode,
  evidenceLinks,
  photos,
  onLinksChange,
  onPhotosChange,
  maxLinks = 10,
  maxPhotos = 5,
}: EvidenceComposerProps) {
  const [activeTab, setActiveTab] = useState<Tab>(
    photos.length > 0 ? "photos" : "links",
  );
  const [newLink, setNewLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  const addLink = () => {
    const trimmed = newLink.trim();
    if (!trimmed) {
      return;
    }

    if (evidenceLinks.length >= maxLinks) {
      setLinkError(`Maximum ${maxLinks} links`);
      return;
    }

    try {
      const url = new URL(trimmed);
      if (!["http:", "https:"].includes(url.protocol)) {
        setLinkError("Must be an http or https URL");
        return;
      }
    } catch (_err) {
      setLinkError("Enter a valid URL");
      return;
    }

    if (evidenceLinks.includes(trimmed)) {
      setLinkError("Already added");
      return;
    }

    onLinksChange([...evidenceLinks, trimmed]);
    setNewLink("");
    setLinkError(null);
  };

  const removeLink = (url: string) => {
    onLinksChange(evidenceLinks.filter((l) => l !== url));
  };

  const totalEvidence = evidenceLinks.length + photos.length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">
          Evidence{" "}
          <span className="text-muted-foreground font-normal">
            ({totalEvidence} item{totalEvidence !== 1 ? "s" : ""})
          </span>
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg bg-input p-0.5">
        <button
          type="button"
          onClick={() => setActiveTab("photos")}
          className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "photos"
              ? "bg-surface text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Photos{photos.length > 0 ? ` (${photos.length})` : ""}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("links")}
          className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "links"
              ? "bg-surface text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Links{evidenceLinks.length > 0 ? ` (${evidenceLinks.length})` : ""}
        </button>
      </div>

      {/* Photo tab */}
      {activeTab === "photos" && (
        <PhotoUpload
          workspaceCode={workspaceCode}
          existingPhotos={photos}
          maxPhotos={maxPhotos}
          onPhotosChange={onPhotosChange}
        />
      )}

      {/* Links tab */}
      {activeTab === "links" && (
        <div className="space-y-2">
          {/* Existing links */}
          {evidenceLinks.length > 0 && (
            <div className="space-y-1.5">
              {evidenceLinks.map((url) => {
                let hostname = url;
                try {
                  hostname = new URL(url).hostname;
                } catch (_err) {
                  // keep full url
                }
                return (
                  <div
                    key={url}
                    className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-xs text-primary/70 hover:text-primary truncate transition-colors"
                    >
                      {hostname} ↗
                    </a>
                    <button
                      type="button"
                      onClick={() => removeLink(url)}
                      className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add link input */}
          {evidenceLinks.length < maxLinks && (
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="https://..."
                value={newLink}
                onChange={(e) => {
                  setNewLink(e.target.value);
                  setLinkError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLink();
                  }
                }}
                className="flex-1 h-10 rounded-input border border-border bg-input px-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30"
              />
              <button
                type="button"
                onClick={addLink}
                className="h-10 rounded-button border border-border bg-card px-4 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-border-hover transition-colors"
              >
                Add
              </button>
            </div>
          )}

          {linkError && <p className="text-xs text-destructive">{linkError}</p>}

          <p className="text-[10px] text-foreground/30">
            {evidenceLinks.length}/{maxLinks} links · GitHub, Figma, deployed
            URL, etc.
          </p>
        </div>
      )}
    </div>
  );
}
