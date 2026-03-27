"use client";

import Link from "next/link";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Builder } from "@/types/accelerator";

// ── Helpers ──────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// ── Component ────────────────────────────────────────────────────────

export function MetricWidget({
  builder,
  onBuilderUpdate,
}: {
  builder: Builder;
  onBuilderUpdate?: (builder: Builder) => void;
}) {
  const hasMetric = !!builder.metricLabel && !!builder.metricValue;

  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(builder.metricValue ?? "");
  const [saving, setSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync value when builder prop changes
  useEffect(() => {
    setValue(builder.metricValue ?? "");
  }, [builder.metricValue]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  // Cleanup confirm timer
  useEffect(() => {
    return () => {
      if (confirmTimer.current) {
        clearTimeout(confirmTimer.current);
      }
    };
  }, []);

  const handleSave = useCallback(async () => {
    const trimmed = value.trim();
    if (!trimmed || trimmed === builder.metricValue) {
      setEditing(false);
      setValue(builder.metricValue ?? "");
      return;
    }

    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }

      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          metricValue: trimmed,
          metricUpdatedAt: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { builder: Builder };
        if (data.builder && onBuilderUpdate) {
          onBuilderUpdate(data.builder);
        }
        setEditing(false);
        setShowConfirm(true);
        confirmTimer.current = setTimeout(() => setShowConfirm(false), 2000);
      }
    } catch (_err) {
      // Silently fail — the value stays in the input for retry
    } finally {
      setSaving(false);
    }
  }, [value, builder.metricValue, onBuilderUpdate]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      void handleSave();
    }
    if (e.key === "Escape") {
      setEditing(false);
      setValue(builder.metricValue ?? "");
    }
  };

  // ── No metric set ──────────────────────────────────────────────────

  if (!hasMetric) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Track Your Impact
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Track a number that shows your impact.
        </p>
        <Link
          href="/dashboard/settings"
          className="mt-2 inline-block text-xs text-primary hover:text-primary transition-colors"
        >
          Set one up in settings →
        </Link>
      </div>
    );
  }

  // ── Metric exists ──────────────────────────────────────────────────

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        Track Your Impact
      </p>

      <div className="mt-2 flex items-center gap-2">
        <span className="text-xs text-muted-foreground shrink-0">
          {builder.metricLabel}:
        </span>

        {editing ? (
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => void handleSave()}
            disabled={saving}
            className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-foreground outline-none border-b border-ring/40 pb-0.5"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="min-w-0 text-left text-lg font-semibold text-foreground hover:text-primary transition-colors cursor-text"
          >
            {builder.metricValue}
          </button>
        )}

        {editing ? (
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="shrink-0 text-xs text-primary hover:text-primary transition-colors disabled:opacity-50"
          >
            {saving ? "..." : "Update"}
          </button>
        ) : showConfirm ? (
          <span className="shrink-0 text-xs text-success animate-pulse">
            Updated
          </span>
        ) : null}
      </div>

      <div className="mt-1.5 flex items-center gap-2">
        {builder.metricUpdatedAt &&
          (() => {
            const d =
              builder.metricUpdatedAt instanceof Date
                ? builder.metricUpdatedAt
                : new Date(builder.metricUpdatedAt as unknown as string);
            if (isNaN(d.getTime())) {
              return null;
            }
            const days = Math.floor((Date.now() - d.getTime()) / 86400000);
            const label =
              days === 0
                ? "today"
                : days === 1
                  ? "yesterday"
                  : days < 30
                    ? `${days}d ago`
                    : `${Math.floor(days / 30)}mo ago`;
            return (
              <p className="text-[10px] text-foreground/25">
                Last updated: {label}
              </p>
            );
          })()}
      </div>
    </div>
  );
}
