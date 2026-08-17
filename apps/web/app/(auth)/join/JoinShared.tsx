"use client";

import { Lock } from "@/icons";
import { cn } from "@/lib/utils";

export function JoinPrivacyNote({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-card border border-border bg-muted/20 px-3.5 py-3",
        className,
      )}
    >
      <Lock
        className="mt-0.5 size-3.5 shrink-0 text-success"
        strokeWidth={1.9}
        aria-hidden="true"
      />
      <p className="text-[12px] leading-5 text-foreground-secondary">
        <span className="font-medium text-foreground">Private by default.</span>{" "}
        Your account and work stay private until you explicitly choose to share
        them.
      </p>
    </div>
  );
}
