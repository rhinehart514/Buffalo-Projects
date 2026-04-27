"use client";

import { Bookmark, ExternalLink, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { auth } from "@/services/firebase";
import { logger } from "@/utils/logger";

interface ApplyPanelProps {
  id: string;
  link: string;
  disabled?: boolean;
}

function ApplyPanelRoot({ id, link, disabled }: ApplyPanelProps) {
  const handleClick = () => {
    // Best-effort click logging; do not block navigation.
    void fetch("/api/opportunities/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ opportunityId: id }),
    }).catch((err) => logger.warn("opp click log failed", err));
  };

  if (disabled || !link) {
    return (
      <button
        type="button"
        disabled
        className="flex h-10 w-full items-center justify-center rounded-xl font-sans text-[14px] font-medium opacity-50"
        style={{ background: "#EAEDF3", color: "#0A0D14" }}
      >
        {disabled ? "Closed" : "No link"}
      </button>
    );
  }

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label="Apply now (opens external site)"
      className="apply-cta flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 font-sans text-[14px] font-medium transition-all"
      style={{
        background: "#EAEDF3",
        color: "#0A0D14",
        boxShadow: "0 2px 12px rgba(59,130,246,0.08)",
      }}
    >
      Apply now
      <ExternalLink size={14} strokeWidth={1.5} aria-hidden />
      <span className="sr-only">(opens in new tab)</span>
    </a>
  );
}

function SaveButton({ id }: { id: string }) {
  const [saved, setSaved] = useState(false);

  const onClick = () => {
    if (!auth?.currentUser) {
      toast("Sign in to save opportunities");
      return;
    }
    setSaved((s) => !s);
    // TODO: persist save to /api/opportunities/[id]/save
    void id;
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl font-sans text-[13px] font-medium transition-colors"
      style={{
        background: "transparent",
        border: saved
          ? "1px solid rgba(59,130,246,0.3)"
          : "1px solid rgba(255,255,255,0.04)",
        color: saved ? "#3B82F6" : "#8B8FA5",
      }}
    >
      <Bookmark
        size={14}
        strokeWidth={1.5}
        fill={saved ? "currentColor" : "none"}
      />
      {saved ? "Saved" : "Save"}
    </button>
  );
}

function ShareButton({ title, org }: { title: string; org: string }) {
  const onClick = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const shareData = {
      title: `${title} — ${org}`,
      text: `${title} at ${org}`,
      url,
    };
    try {
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function"
      ) {
        await navigator.share(shareData);
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast("Link copied");
      }
    } catch (err) {
      logger.warn("share failed", err);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl font-sans text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
      style={{ border: "1px solid rgba(255,255,255,0.04)" }}
    >
      <Share2 size={14} strokeWidth={1.5} aria-hidden />
      Share
    </button>
  );
}

export const ApplyPanel = Object.assign(ApplyPanelRoot, {
  SaveButton,
  ShareButton,
});
