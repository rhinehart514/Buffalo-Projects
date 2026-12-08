"use client";

import { useClipboard } from "@/components/common/useClipboard";
import { Button } from "@/components/ui/Button";

/** Copies the README badge markdown; the text stays selectable without it. */
export function CopyBadge({ markdown }: { markdown: string }) {
  const { copied, copy } = useClipboard();
  return (
    <Button
      variant="secondary"
      widest="Copy markdown"
      onClick={() => void copy(markdown)}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy markdown"}</span>
    </Button>
  );
}
