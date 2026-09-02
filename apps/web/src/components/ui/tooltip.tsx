"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import * as React from "react";

import { cn } from "@/lib/utils";

type TooltipProviderProps = React.ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Provider
> & {
  /** Compatibility alias for the former Radix provider API. */
  delayDuration?: number;
};

function TooltipProvider({
  delayDuration,
  delay,
  ...props
}: TooltipProviderProps) {
  return (
    <TooltipPrimitive.Provider delay={delay ?? delayDuration} {...props} />
  );
}

interface TooltipDescriptionContextValue {
  id: string;
  open: boolean;
}

const TooltipDescriptionContext =
  React.createContext<TooltipDescriptionContextValue | null>(null);

function Tooltip({
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Root>) {
  const descriptionId = React.useId();
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(
    defaultOpen ?? false,
  );
  const resolvedOpen = open ?? uncontrolledOpen;
  const handleOpenChange: NonNullable<
    React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Root>["onOpenChange"]
  > = (nextOpen, eventDetails) => {
    setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen, eventDetails);
  };

  return (
    <TooltipDescriptionContext.Provider
      value={{ id: descriptionId, open: resolvedOpen }}
    >
      <TooltipPrimitive.Root
        {...props}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={handleOpenChange}
      />
    </TooltipDescriptionContext.Provider>
  );
}

type TooltipTriggerProps = React.ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Trigger
> & {
  asChild?: boolean;
};

const TooltipTrigger = React.forwardRef<HTMLButtonElement, TooltipTriggerProps>(
  (
    {
      asChild,
      children,
      render,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) => {
    const description = React.useContext(TooltipDescriptionContext);
    const child = React.isValidElement<{ children?: React.ReactNode }>(children)
      ? children
      : undefined;
    return (
      <TooltipPrimitive.Trigger
        ref={ref}
        render={render ?? (asChild ? child : undefined)}
        aria-describedby={
          ariaDescribedBy ?? (description?.open ? description.id : undefined)
        }
        {...props}
      >
        {asChild ? child?.props.children : children}
      </TooltipPrimitive.Trigger>
    );
  },
);
TooltipTrigger.displayName = "TooltipTrigger";

type TooltipContentProps = React.ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Popup
> & {
  sideOffset?: number;
  side?: React.ComponentPropsWithoutRef<
    typeof TooltipPrimitive.Positioner
  >["side"];
  align?: React.ComponentPropsWithoutRef<
    typeof TooltipPrimitive.Positioner
  >["align"];
};

const tooltipPopupMotion =
  "origin-[var(--transform-origin)] transition-[opacity,transform,translate,scale] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:scale-[.985] data-[ending-style]:scale-[.985] data-[starting-style]:translate-y-0.5 data-[ending-style]:translate-y-0.5 data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:-translate-y-0.5 data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:translate-y-0.5 data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:translate-x-0.5 data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:-translate-x-0.5 data-[ending-style]:duration-[calc(var(--bp-motion-micro)_-_30ms)] data-[ending-style]:ease-[var(--bp-ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";

const TooltipContent = React.forwardRef<HTMLDivElement, TooltipContentProps>(
  (
    { className, sideOffset = 6, side = "top", align, children, id, ...props },
    ref,
  ) => {
    const description = React.useContext(TooltipDescriptionContext);
    return (
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner
          side={side}
          align={align}
          sideOffset={sideOffset}
          className="z-50 data-[instant]:transition-none"
        >
          <TooltipPrimitive.Popup
            ref={ref}
            id={id ?? description?.id}
            role="tooltip"
            className={cn(
              "overflow-hidden rounded-control border border-border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-lg",
              tooltipPopupMotion,
              className,
            )}
            {...props}
          >
            {children}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    );
  },
);
TooltipContent.displayName = "TooltipContent";

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
