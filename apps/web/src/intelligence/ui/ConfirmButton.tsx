"use client";

import { useId, useRef, useState } from "react";

/** Inline, keyboard-accessible confirmation. No blocking browser dialogs. */
export function ConfirmButton({
  label,
  question,
  disabled = false,
  onConfirm,
}: {
  label: string;
  question: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <span className="intel-confirm">
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      {open ? (
        <span
          id={id}
          role="group"
          aria-label={question}
          className="intel-confirm-body"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              trigger.current?.focus();
            }
          }}
        >
          <span>{question}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            Confirm {label.toLowerCase()}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            Cancel
          </button>
        </span>
      ) : null}
    </span>
  );
}
