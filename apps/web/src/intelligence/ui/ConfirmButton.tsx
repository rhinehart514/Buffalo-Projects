"use client";

import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";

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
      <Button
        ref={trigger}
        variant="outline"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      {open ? (
        // Escape from either button inside the group cancels; the buttons are the controls.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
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
          <Button
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            Confirm {label.toLowerCase()}
          </Button>
          <Button
            variant="outline"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            Cancel
          </Button>
        </span>
      ) : null}
    </span>
  );
}
