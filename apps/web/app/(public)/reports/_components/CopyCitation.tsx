"use client";

import { useClipboard } from "@/components/common/useClipboard";

/** Copies a citation; the text stays selectable on the page without it. */
export function CopyCitation({
  text,
  label,
  className,
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const { copied, copy } = useClipboard();
  return (
    <button type="button" className={className} onClick={() => void copy(text)}>
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
