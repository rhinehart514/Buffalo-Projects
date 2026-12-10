"use client";

import type { ComponentProps } from "react";

import { useClipboard } from "@/components/common/useClipboard";
import { Button } from "@/components/ui/Button";

type ButtonProps = ComponentProps<typeof Button>;

/** Copies text to paste elsewhere; the text stays selectable without it. */
export function CopyButton({
  text,
  label = "Copy",
  variant = "primary",
  size = "md",
}: {
  text: string;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const { copied, copy } = useClipboard();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      widest={label.length > "Copied".length ? label : "Copied"}
      onClick={() => void copy(text)}
    >
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}
