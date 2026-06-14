"use client";

import { useEffect, useRef, useState } from "react";

import {
  useHandleAvailability,
  type HandleStatus,
} from "./useHandleAvailability";

import { Check, Loader2 } from "@/icons";
import { sanitizeHandle } from "@/lib/handle";
import { cn } from "@/lib/utils";

export type { HandleStatus };

interface HandleClaimerProps {
  value: string;
  onChange: (next: string) => void;
  onStatusChange?: (status: HandleStatus) => void;
  /** Fired when Enter is pressed on an available handle. */
  onEnter?: () => void;
  /** One-click handle ideas rendered as "try …" chips. */
  suggestions?: string[];
  autoFocus?: boolean;
}

/**
 * The signature handle claimer for the join flow: the handle rendered inline
 * with an "@" affordance, an availability pill, a status line, and one-click
 * suggestions. Same availability backend as HandleInput (via
 * {@link useHandleAvailability}) — just the larger, commit-first presentation.
 * Themed with the repo's tokens. No public URL is shown here: the handle is the
 * account/workspace identifier, and public links are not live yet.
 */
export function HandleClaimer({
  value,
  onChange,
  onStatusChange,
  onEnter,
  suggestions = [],
  autoFocus = true,
}: HandleClaimerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [focused, setFocused] = useState(false);
  const [width, setWidth] = useState(80);

  const { status, error } = useHandleAvailability(value);
  const available = status === "available";
  const taken = status === "taken";
  const invalid = status === "invalid";

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  // Auto-size the input to its content so the handle reads as one line.
  useEffect(() => {
    if (measureRef.current) {
      setWidth(Math.max(70, measureRef.current.offsetWidth + 4));
    }
  }, [value]);

  useEffect(() => {
    if (!autoFocus) {
      return;
    }
    const id = setTimeout(() => inputRef.current?.focus(), 220);
    return () => clearTimeout(id);
  }, [autoFocus]);

  const statusLine = (() => {
    if (status === "idle") {
      return {
        cls: "text-foreground-secondary",
        text: "Lowercase letters, numbers, and hyphens.",
        dot: null as string | null,
      };
    }
    if (status === "checking") {
      return {
        cls: "text-foreground-secondary",
        text: "Checking availability…",
        dot: null,
      };
    }
    if (taken || invalid) {
      return {
        cls: "text-destructive",
        text: error ?? "Not available.",
        dot: "destructive",
      };
    }
    return {
      cls: "text-success",
      text: "Available — this one's yours.",
      dot: "success",
    };
  })();

  return (
    <div className="flex flex-col gap-3">
      {/* The handle claimer */}
      <button
        type="button"
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "group flex w-full items-center gap-2 rounded-input border bg-card px-4 py-4 text-left transition-colors",
          focused
            ? available
              ? "border-success ring-2 ring-success/25"
              : "border-border-strong ring-2 ring-foreground/5"
            : "border-border hover:border-border-strong",
        )}
      >
        <span className="flex flex-1 items-baseline overflow-hidden font-mono text-[19px] leading-tight tracking-tight sm:text-[22px]">
          <span className="shrink-0 text-foreground-secondary">@</span>
          <span className="relative inline-flex items-baseline">
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => onChange(sanitizeHandle(e.target.value))}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && available) {
                  e.preventDefault();
                  onEnter?.();
                }
              }}
              placeholder="yourname"
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="off"
              maxLength={30}
              aria-label="Your handle"
              style={{ width }}
              className={cn(
                "border-0 bg-transparent p-0 font-mono outline-hidden placeholder:text-foreground-tertiary",
                available ? "text-success" : "text-foreground",
              )}
            />
            <span
              ref={measureRef}
              aria-hidden="true"
              className="invisible absolute whitespace-pre font-mono text-[19px] tracking-tight sm:text-[22px]"
            >
              {value || "yourname"}
            </span>
          </span>
        </span>

        {/* Availability pill */}
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition-all",
            status === "idle" || status === "checking"
              ? available
                ? ""
                : "opacity-0"
              : "opacity-100",
            available && "border-success/40 bg-success/15 text-success",
            (taken || invalid) &&
              "border-destructive/40 bg-destructive/10 text-destructive",
            status === "checking" &&
              "border-border bg-transparent text-foreground-secondary opacity-100",
          )}
        >
          {status === "checking" && (
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          )}
          {available && (
            <Check className="size-3" strokeWidth={2.4} aria-hidden="true" />
          )}
          {available
            ? "available"
            : taken
              ? "taken"
              : invalid
                ? "invalid"
                : status === "checking"
                  ? "checking"
                  : ""}
        </span>
      </button>

      {/* Status line */}
      <div
        aria-live="polite"
        className={cn(
          "flex min-h-[1.25rem] items-center gap-2 font-mono text-[13px]",
          statusLine.cls,
        )}
      >
        {statusLine.dot && (
          <span
            className={cn(
              "size-1.5 rounded-full",
              statusLine.dot === "success" ? "bg-success" : "bg-destructive",
            )}
            aria-hidden="true"
          />
        )}
        <span>{statusLine.text}</span>
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[12px] text-foreground-secondary">
            try
          </span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(sanitizeHandle(s))}
              className="rounded-button border border-border bg-muted/45 px-2.5 py-1 font-mono text-[13px] text-foreground-secondary transition-colors hover:border-border-strong hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
