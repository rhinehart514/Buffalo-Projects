"use client";

import { m } from "framer-motion";
import { useState } from "react";
import { toast } from "sonner";

import { GoPublicModal } from "./GoPublicModal";

import { getIdToken } from "@/lib/getIdToken";
import { SPRING } from "@/lib/animations";
import { privacyLabel, privacyDescription } from "@/lib/privacy";
import type { ProjectPrivacy } from "@/types/accelerator";

interface PrivacyControlProps {
  currentPrivacy: ProjectPrivacy;
  handle: string;
  onPrivacyChange: (privacy: ProjectPrivacy) => void;
}

const PRIVACY_OPTIONS: ProjectPrivacy[] = ["private", "link", "public"];

export function PrivacyControl({
  currentPrivacy,
  handle,
  onPrivacyChange,
}: PrivacyControlProps) {
  const [updating, setUpdating] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  const handleChange = async (privacy: ProjectPrivacy) => {
    if (privacy === currentPrivacy) {
      return;
    }

    setUpdating(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        toast.error("Not authenticated");
        return;
      }

      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ privacy }),
      });

      if (!res.ok) {
        toast.error("Failed to update privacy");
        return;
      }

      onPrivacyChange(privacy);

      // Trigger celebration when going public
      if (privacy === "public") {
        setShowCelebration(true);
      } else {
        toast.success(`Page set to ${privacyLabel(privacy).toLowerCase()}`);
      }
    } catch {
      toast.error("Failed to update privacy");
    } finally {
      setUpdating(false);
    }
  };

  const pageUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/b/${handle}`
      : `https://buffaloprojects.com/b/${handle}`;

  return (
    <>
      <div className="space-y-2">
        <p className="text-xs font-medium text-foreground">Page visibility</p>

        {/* Segmented control */}
        <div className="relative flex gap-0.5 rounded-lg bg-input p-0.5">
          {/* Sliding indicator */}
          <m.div
            layoutId="privacy-indicator"
            className="absolute top-0.5 bottom-0.5 rounded-md bg-surface shadow-sm"
            style={{
              width: `calc(${100 / PRIVACY_OPTIONS.length}% - 2px)`,
              left: `calc(${(PRIVACY_OPTIONS.indexOf(currentPrivacy) * 100) / PRIVACY_OPTIONS.length}% + 1px)`,
            }}
            transition={SPRING.butter}
          />
          {PRIVACY_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => void handleChange(option)}
              disabled={updating}
              className={`relative z-10 flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                currentPrivacy === option
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              } ${updating ? "opacity-50" : ""}`}
            >
              {privacyLabel(option)}
            </button>
          ))}
        </div>

        <p className="text-[10px] text-foreground/30">
          {privacyDescription(currentPrivacy)}
        </p>
      </div>

      <GoPublicModal
        isOpen={showCelebration}
        onClose={() => setShowCelebration(false)}
        handle={handle}
        pageUrl={pageUrl}
      />
    </>
  );
}
