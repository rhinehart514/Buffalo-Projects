// MaterialLayer owns translucent overlay depth without ui-surface geometry; Card and Surface are opaque boundaries.
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

const materialLayerVariants = cva(
  "relative border text-foreground transition-[background-color,border-color,box-shadow] duration-[var(--bp-motion-micro)] motion-reduce:transition-none",
  {
    variants: {
      tone: {
        quiet: "border-border bg-card",
        strong:
          "border-border-hover bg-surface-elevated shadow-[var(--bp-shadow-floating)]",
      },
    },
    defaultVariants: { tone: "quiet" },
  },
);

export interface MaterialLayerProps
  extends
    ComponentPropsWithRef<"div">,
    VariantProps<typeof materialLayerVariants> {
  children: ReactNode;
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
      data-tone={tone ?? "quiet"}
      className={cn(materialLayerVariants({ tone }), className)}
      {...props}
    >
      {children}
    </div>
  );
}
