"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

import { CheckCircle, Loader2, XCircle } from "@/icons";
import { validateHandle } from "@/lib/handle";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

export type HandleStatus =
  | "idle"
  | "checking"
  | "available"
  | "taken"
  | "invalid";

interface HandleInputProps {
  value: string;
  onChange: (next: string) => void;
  onStatusChange?: (status: HandleStatus) => void;
  label?: string;
  id?: string;
  placeholder?: string;
  autoFocus?: boolean;
}

/**
 * Handle input with live availability check (400ms debounce),
 * status indicator inside input, and URL preview below.
 *
 * Per PAGES.md §3.4 /signup + /linkedin-complete.
 */
export function HandleInput({
  value,
  onChange,
  onStatusChange,
  label = "Your handle",
  id = "handle",
  placeholder = "yourhandle",
  autoFocus = false,
}: HandleInputProps) {
  const [status, setStatus] = useState<HandleStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const updateStatus = useCallback(
    (s: HandleStatus, err: string | null = null) => {
      setStatus(s);
      setErrorMsg(err);
      onStatusChange?.(s);
    },
    [onStatusChange],
  );

  const checkAvailability = useCallback(
    async (h: string) => {
      const validationError = validateHandle(h);
      if (validationError) {
        updateStatus("invalid", validationError);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      updateStatus("checking");
      try {
        const res = await fetch(
          `/api/builder/handle-check?handle=${encodeURIComponent(h)}`,
          { signal: controller.signal },
        );
        const data = (await res.json()) as {
          available: boolean;
          error?: string;
        };
        if (data.available) {
          updateStatus("available");
        } else {
          updateStatus("taken", data.error ?? `${h} is taken.`);
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
        logger.error("Handle availability check failed:", err);
        updateStatus("invalid", "Could not check availability.");
      }
    },
    [updateStatus],
  );

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const sanitized = e.target.value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-{2,}/g, "-")
      .slice(0, 30);
    onChange(sanitized);
    updateStatus("idle");

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    if (sanitized.length === 0) {
      return;
    }
    debounceRef.current = setTimeout(() => {
      void checkAvailability(sanitized);
    }, 400);
  };

  // Re-check when value is set externally (e.g. suggestion chip clicked)
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      abortRef.current?.abort();
    };
  }, []);

  const showAvailable = status === "available" && value.length > 0;
  const showError =
    (status === "taken" || status === "invalid") && value.length > 0;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-foreground-secondary"
      >
        {label}
      </label>
      <div
        className={cn(
          "relative flex h-11 items-center rounded-button border bg-[rgba(255,255,255,0.024)] backdrop-blur-surface",
          "border-[rgba(255,255,255,0.063)] transition-colors",
          "focus-within:border-[rgba(59,130,246,0.4)]",
          showError &&
            "border-[rgba(232,93,93,0.5)] focus-within:border-[rgba(232,93,93,0.5)]",
        )}
      >
        <span
          className="pl-3.5 pr-1 text-[13px] font-medium text-foreground-secondary select-none"
          aria-hidden="true"
        >
          b/
        </span>
        <input
          id={id}
          type="text"
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          autoFocus={autoFocus}
          maxLength={30}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={showError || undefined}
          aria-describedby={`${id}-status`}
          className="flex-1 bg-transparent pr-10 text-[14px] text-foreground placeholder:text-foreground-secondary/60 outline-none"
        />
        <div className="absolute right-3 flex h-4 w-4 items-center justify-center">
          {status === "checking" && (
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-foreground-secondary"
              aria-hidden="true"
            />
          )}
          {status === "available" && value.length > 0 && (
            <CheckCircle
              className="h-3.5 w-3.5 text-success"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          )}
          {(status === "taken" || status === "invalid") && value.length > 0 && (
            <XCircle
              className="h-3.5 w-3.5 text-destructive"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      <div
        id={`${id}-status`}
        aria-live="polite"
        className="min-h-[1rem] text-[12px]"
      >
        {showAvailable && (
          <p className="text-foreground-secondary">
            buffaloprojects.com/b/
            <span style={{ color: "rgba(59,130,246,0.85)" }}>{value}</span>
          </p>
        )}
        {showError && errorMsg && (
          <p className="text-destructive">{errorMsg}</p>
        )}
      </div>
    </div>
  );
}
