"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  useHandleAvailability,
  type HandleStatus,
} from "./useHandleAvailability";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AlertCircle, Check, Loader2 } from "@/icons";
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
 * with an "@" affordance, explicit availability, and one-click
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
  const inputId = useId();
  const statusId = useId();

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
        icon: null,
      };
    }
    if (status === "checking") {
      return {
        cls: "text-foreground-secondary",
        text: "Checking availability…",
        icon: <Loader2 aria-hidden className="size-3.5" />,
      };
    }
    if (taken || invalid) {
      return {
        cls: "text-destructive",
        text: error ?? "Not available.",
        icon: <AlertCircle aria-hidden className="size-3.5" />,
      };
    }
    return {
      cls: "text-success",
      text: "Available — this one's yours.",
      icon: <Check aria-hidden className="size-3.5" strokeWidth={2.2} />,
    };
  })();

  return (
    <div data-slot="handle-claimer" className="flex flex-col gap-4">
      <label
        htmlFor={inputId}
        className="text-[13px] font-medium text-foreground"
      >
        Choose your handle
      </label>
      {/* Pointer convenience: clicking the prefix focuses the input, which
          keyboard users reach directly. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        onMouseDown={(event) => {
          if (event.target !== inputRef.current) {
            event.preventDefault();
            inputRef.current?.focus();
          }
        }}
        className={cn(
          "group flex min-h-14 w-full items-center gap-2 rounded-control border bg-background px-4 py-3 text-left transition-[border-color,box-shadow,background-color] duration-[var(--bp-motion-micro)] motion-reduce:transition-none",
          focused
            ? available
              ? "border-success ring-2 ring-success/20"
              : "border-ring ring-2 ring-ring/20"
            : "border-input hover:border-border-hover",
          (taken || invalid) && "border-destructive/70",
        )}
      >
        <span className="flex min-w-0 flex-1 items-baseline overflow-hidden font-sans text-[19px] leading-tight tracking-tight sm:text-[22px]">
          <span className="shrink-0 text-foreground-secondary">@</span>
          <span className="relative inline-flex items-baseline">
            <Input
              ref={inputRef}
              id={inputId}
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
              aria-describedby={statusId}
              aria-invalid={taken || invalid || undefined}
              aria-busy={status === "checking" || undefined}
              style={{ width }}
              className={cn(
                "ui-handle-inline h-auto min-h-0 w-auto rounded-control border-0 bg-transparent p-0 font-sans text-[19px] outline-hidden placeholder:text-foreground-tertiary hover:border-transparent focus-visible:border-transparent sm:h-auto sm:text-[22px]",
                available ? "text-success" : "text-foreground",
              )}
            />
            <span
              ref={measureRef}
              aria-hidden="true"
              className="invisible absolute whitespace-pre font-sans text-[19px] tracking-tight sm:text-[22px]"
            >
              {value || "yourname"}
            </span>
          </span>
        </span>

        {status !== "idle" ? (
          <span
            aria-hidden
            className={cn(
              "inline-flex shrink-0 items-center gap-2 text-[12px] font-medium",
              available && "text-success",
              (taken || invalid) && "text-destructive",
              status === "checking" && "text-foreground-secondary",
            )}
          >
            {statusLine.icon}
          </span>
        ) : null}
      </div>

      <div
        id={statusId}
        aria-live="polite"
        role={taken || invalid ? "alert" : "status"}
        className={cn(
          "flex min-h-5 items-center gap-2 text-[12px] leading-5",
          statusLine.cls,
        )}
      >
        {statusLine.icon}
        <span>{statusLine.text}</span>
      </div>

      {suggestions.length > 0 && (
        <div aria-label="Handle suggestions" className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <Button
              key={s}
              type="button"
              variant="ghost"
              size="content"
              onClick={() => onChange(sanitizeHandle(s))}
              className="focus-blue inline-flex min-h-8 items-center rounded-control border border-border bg-transparent px-6 font-sans text-[12px] text-foreground-secondary transition-colors hover:border-border-hover hover:bg-accent hover:text-foreground pointer-coarse:min-h-11"
            >
              Try @{s}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
