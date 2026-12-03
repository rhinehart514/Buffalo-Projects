"use client";

import { useClipboard } from "@/components/common/useClipboard";
import { Button } from "@/components/ui/Button";

/** Copies text to paste elsewhere; the text stays selectable without it. */
export function CopyText({
  text,
  label,
  variant = "outline",
  size = "sm",
}: {
  text: string;
  label: string;
  variant?: "primary" | "outline" | "ghost";
  size?: "sm" | "md";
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
