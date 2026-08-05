import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface MaterialLayerProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode;
  tone?: "quiet" | "strong";
}

export function MaterialLayer({
  children,
  tone = "quiet",
  className,
  ...props
}: MaterialLayerProps) {
  return (
    <div
      data-slot="material-layer"
      className={cn(
        "relative border border-border bg-card",
        tone === "strong" && "border-border-hover bg-surface-elevated",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
