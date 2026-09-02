import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative w-full rounded-panel border px-4 py-3 text-sm",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-foreground",
        destructive:
          "border-destructive/45 bg-destructive/10 text-foreground [&_[data-slot=alert-description]]:text-destructive",
        success:
          "border-success/40 bg-success/10 text-foreground [&_[data-slot=alert-description]]:text-foreground-secondary",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface AlertProps
  extends
    Omit<ComponentPropsWithoutRef<"div">, "title">,
    VariantProps<typeof alertVariants> {
  title?: ReactNode;
}

export function Alert({
  className,
  variant,
  title,
  children,
  ...props
}: AlertProps) {
  return (
    <div
      {...props}
      data-slot="alert"
      data-variant={variant ?? "default"}
      className={cn(alertVariants({ variant }), className)}
    >
      {title ? (
        <h3 data-slot="alert-title" className="font-medium leading-5">
          {title}
        </h3>
      ) : null}
      {children ? (
        <div
          data-slot="alert-description"
          className={cn("leading-relaxed", title && "mt-1")}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export { alertVariants };
