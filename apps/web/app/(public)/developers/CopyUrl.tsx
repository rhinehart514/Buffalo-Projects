"use client";

import { useClipboard } from "@/components/common/useClipboard";
import { Button } from "@/components/ui/Button";

/** The server URL with a copy button, for clients that take it pasted. */
export function CopyUrl({ value }: { value: string }) {
  const { copied, copy } = useClipboard();

  return (
    <span className="mt-3 flex items-center gap-2">
      <code className="min-w-0 flex-1 break-all font-mono text-sm text-foreground">
        {value}
      </code>
      <Button type="button" onClick={() => void copy(value)} aria-live="polite">
        {copied ? "Copied" : "Copy"}
      </Button>
    </span>
  );
}
