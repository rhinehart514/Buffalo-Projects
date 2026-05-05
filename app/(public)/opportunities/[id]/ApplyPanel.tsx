"use client";

import { Bookmark, ExternalLink, Loader2, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { auth } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface ApplyPanelProps {
  id: string;
  link: string;
  disabled?: boolean;
}

function ApplyPanelRoot({ id, link, disabled }: ApplyPanelProps) {
  const { user, builderHandle, setBuilderHandle } = useAuthStore();
  const [resolvedBuilderHandle, setResolvedBuilderHandle] = useState<
    string | null
  >(builderHandle);
  const [applied, setApplied] = useState(false);
  const [checkingApplied, setCheckingApplied] = useState(true);
  const [trackingApply, setTrackingApply] = useState(false);

  useEffect(() => {
    setResolvedBuilderHandle(builderHandle);
  }, [builderHandle]);

  useEffect(() => {
    const loadBuilderHandle = async () => {
      if (!user || builderHandle) {
        return;
      }

      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          builder?: { handle?: string | null };
        };
        const handle = data.builder?.handle;
        if (handle) {
          setResolvedBuilderHandle(handle);
          setBuilderHandle(handle);
        }
      } catch (err) {
        logger.warn("builder handle lookup failed", err);
      }
    };

    void loadBuilderHandle();
  }, [builderHandle, setBuilderHandle, user]);

  useEffect(() => {
    const checkApplied = async () => {
      if (!user) {
        setCheckingApplied(false);
        return;
      }

      try {
        const token = await getIdToken();
        if (!token) {
          setCheckingApplied(false);
          return;
        }
        const res = await fetch(
          `/api/opportunities/apply/check?opportunityId=${encodeURIComponent(id)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (res.ok) {
          const data = (await res.json()) as { applied?: boolean };
          setApplied(Boolean(data.applied));
        }
      } catch (err) {
        logger.warn("apply status check failed", err);
      } finally {
        setCheckingApplied(false);
      }
    };

    void checkApplied();
  }, [id, user]);

  const trackApplication = async () => {
    if (!user || applied) {
      return;
    }
    setTrackingApply(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const proofUrl =
        resolvedBuilderHandle && typeof window !== "undefined"
          ? `${window.location.origin}/b/${resolvedBuilderHandle}`
          : null;
      const res = await fetch("/api/opportunities/apply", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          opportunityId: id,
          message: proofUrl
            ? `Applied with Buffalo proof page: ${proofUrl}`
            : "Applied from Buffalo Projects.",
        }),
      });
      if (res.ok || res.status === 409) {
        setApplied(true);
      }
    } catch (err) {
      logger.warn("apply tracking failed", err);
    } finally {
      setTrackingApply(false);
    }
  };

  const handleClick = () => {
    // Best-effort click logging; do not block navigation.
    void fetch("/api/opportunities/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ opportunityId: id }),
    }).catch((err) => logger.warn("opp click log failed", err));
    void trackApplication();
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

  const proofHref =
    resolvedBuilderHandle && typeof window !== "undefined"
      ? `${window.location.origin}/b/${resolvedBuilderHandle}`
      : null;

  return (
    <div className="space-y-3">
      {user && (
        <div
          className="rounded-[14px] px-3 py-2.5"
          style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.032)",
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] font-medium text-[#EAEDF3]">
              {checkingApplied
                ? "Checking application status..."
                : applied
                  ? "Application tracked"
                  : "Use your proof page when you apply"}
            </p>
            {applied && (
              <span className="rounded-full bg-[#22c55e]/10 px-2 py-0.5 text-[10px] font-semibold text-[#22c55e]">
                Saved
              </span>
            )}
          </div>
          {proofHref && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(proofHref);
                toast.success("Proof page link copied.");
              }}
              className="mt-2 text-left text-[12px] font-medium text-[#3B82F6] transition-colors hover:text-[#60A5FA]"
            >
              Copy proof page link
            </button>
          )}
        </div>
      )}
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
        {trackingApply
          ? "Tracking..."
          : applied
            ? "Open application"
            : "Apply now"}
        <ExternalLink size={14} strokeWidth={1.5} aria-hidden />
        <span className="sr-only">(opens in new tab)</span>
      </a>
    </div>
  );
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

function SaveButton({ id }: { id: string }) {
  const { user } = useAuthStore();
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Load initial saved state - re-runs when user becomes available
  useEffect(() => {
    const loadSavedState = async () => {
      if (!user) {
        setInitialLoading(false);
        return;
      }

      try {
        const token = await getIdToken();
        if (!token) {
          setInitialLoading(false);
          return;
        }
        const res = await fetch(`/api/opportunities/${id}/save`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { saved: boolean };
          setSaved(data.saved);
        }
      } catch (err) {
        logger.warn("Failed to load saved state", err);
      } finally {
        setInitialLoading(false);
      }
    };

    void loadSavedState();
  }, [id, user]);

  const onClick = useCallback(async () => {
    const user = auth?.currentUser;
    if (!user) {
      toast("Sign in to save opportunities");
      return;
    }

    const newSaved = !saved;
    setSaved(newSaved); // Optimistic update
    setLoading(true);

    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/opportunities/${id}/save`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ saved: newSaved }),
      });

      if (!res.ok) {
        setSaved(!newSaved); // Revert on error
        const data = (await res.json()) as { error?: string };
        toast.error(data.error ?? "Failed to save");
      } else {
        toast(newSaved ? "Opportunity saved" : "Opportunity unsaved");
      }
    } catch (err) {
      setSaved(!newSaved); // Revert on error
      logger.error("Save opportunity failed", err);
      toast.error("Failed to save opportunity");
    } finally {
      setLoading(false);
    }
  }, [id, saved]);

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={loading || initialLoading}
      aria-pressed={saved}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl font-sans text-[13px] font-medium transition-colors disabled:opacity-50"
      style={{
        background: "transparent",
        border: saved
          ? "1px solid rgba(59,130,246,0.3)"
          : "1px solid rgba(255,255,255,0.04)",
        color: saved ? "#3B82F6" : "#8B8FA5",
      }}
    >
      {loading || initialLoading ? (
        <Loader2 size={14} strokeWidth={1.5} className="animate-spin" />
      ) : (
        <Bookmark
          size={14}
          strokeWidth={1.5}
          fill={saved ? "currentColor" : "none"}
        />
      )}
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
