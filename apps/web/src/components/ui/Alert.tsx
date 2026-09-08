import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

const alertVariants = cva("ui-alert", {
  variants: {
    variant: {
      default: "",
      destructive: "ui-tone-danger",
      success: "ui-tone-success",
    },
  },
  defaultVariants: { variant: "default" },
});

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
          className={cn("leading-relaxed", title && "mt-2")}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export { alertVariants };
