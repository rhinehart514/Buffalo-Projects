"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect, type ChangeEvent } from "react";

import {
  useHandleAvailability,
  type HandleStatus,
} from "./useHandleAvailability";

import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { CheckCircle, Loader2, XCircle } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { sanitizeHandle } from "@/lib/handle";

export type { HandleStatus };

interface HandleInputProps {
  value: string;
  onChange: (next: string) => void;
  onStatusChange?: (status: HandleStatus) => void;
  label?: string;
  id?: string;
  placeholder?: string;
  autoFocus?: boolean;
}

/** Compact handle field; debounced availability check. */
export function HandleInput({
  value,
  onChange,
  onStatusChange,
  label = "Your handle",
  id = "handle",
  placeholder = "yourhandle",
  autoFocus = false,
}: HandleInputProps) {
  const { status, error: errorMsg } = useHandleAvailability(value);
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(sanitizeHandle(e.target.value));
  };

  const showAvailable = status === "available" && value.length > 0;
  const showError =
    (status === "taken" || status === "invalid") && value.length > 0;
  const statusIcon =
    status === "checking" ? (
      <Loader2 className="size-3.5 text-ink-2" aria-hidden="true" />
    ) : status === "available" && value.length > 0 ? (
      <CheckCircle
        className="size-3.5 text-link"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ) : (status === "taken" || status === "invalid") && value.length > 0 ? (
      <XCircle
        className="size-3.5 text-error-ink"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ) : null;

  return (
    <Field.Root className="flex flex-col gap-2" invalid={showError}>
      <Field.Label htmlFor={id} className="mb-0 text-control text-ink-2">
        {label}
      </Field.Label>
      <div className="relative">
        <Input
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
          className="h-11 rounded-control bg-well/45 py-0 pl-6 pr-6 text-body"
        />
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-control font-medium text-ink-2 transition-colors duration-[var(--duration-micro)] ease-[var(--ease-out)] select-none peer-focus:text-ink/80 motion-reduce:transition-none"
          aria-hidden="true"
        >
          @
        </span>
        {statusIcon ? (
          <span
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-2"
            aria-hidden="true"
          >
            {statusIcon}
          </span>
        ) : null}
      </div>

      <div id={`${id}-status`} aria-live="polite" className="min-h-4 text-meta">
        <AnimatePresence initial={false}>
          {showAvailable && (
            <m.p
              key="available"
              variants={ANIMATIONS.settle.resolve(reduce)}
              initial="initial"
              animate="animate"
              exit="exit"
              className="text-link"
            >
              Available — this handle is yours.
            </m.p>
          )}
        </AnimatePresence>
        {showError && errorMsg && <p className="text-error-ink">{errorMsg}</p>}
      </div>
    </Field.Root>
  );
}
