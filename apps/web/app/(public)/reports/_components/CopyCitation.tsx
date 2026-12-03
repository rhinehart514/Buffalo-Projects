"use client";

import { useClipboard } from "@/components/common/useClipboard";
import { Button } from "@/components/ui/Button";

/** Copies a citation; the text stays selectable on the page without it. */
export function CopyCitation({ text, label }: { text: string; label: string }) {
  const { copied, copy } = useClipboard();
  return (
    <Button variant="secondary" onClick={() => void copy(text)}>
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}
