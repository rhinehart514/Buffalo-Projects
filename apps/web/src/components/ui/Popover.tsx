"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * The compound popover is the behavior boundary for feature-owned contextual
 * layers. Base UI owns positioning, dismissal, focus, and popup semantics.
 */
function PopoverRoot(props: ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

function PopoverTrigger(
  props: ComponentProps<typeof PopoverPrimitive.Trigger>,
) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

type PopoverPositionerProps = ComponentProps<
  typeof PopoverPrimitive.Positioner
>;

interface PopoverContentProps extends ComponentProps<
  typeof PopoverPrimitive.Popup
> {
  align?: PopoverPositionerProps["align"];
  collisionPadding?: PopoverPositionerProps["collisionPadding"];
  container?: ComponentProps<typeof PopoverPrimitive.Portal>["container"];
  positionerClassName?: string;
  side?: PopoverPositionerProps["side"];
  sideOffset?: PopoverPositionerProps["sideOffset"];
}

/**
 * Shadcn-shaped convenience boundary for the ordinary popover anatomy.
 * Features own the popup's content while this primitive keeps the vendor
 * portal and positioning mechanics out of product composition.
 */
function PopoverContent({
  align = "center",
  collisionPadding = 8,
  container,
  positionerClassName,
  side = "bottom",
  sideOffset = 8,
  ...popupProps
}: PopoverContentProps) {
  return (
    <PopoverPrimitive.Portal container={container}>
      <PopoverPrimitive.Positioner
        className={cn("bp-system z-50", positionerClassName)}
        align={align}
        collisionPadding={collisionPadding}
        data-slot="popover-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <PopoverPrimitive.Popup data-slot="popover-popup" {...popupProps} />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

function PopoverTitle(props: ComponentProps<typeof PopoverPrimitive.Title>) {
  return <PopoverPrimitive.Title data-slot="popover-title" {...props} />;
}

function PopoverDescription(
  props: ComponentProps<typeof PopoverPrimitive.Description>,
) {
  return (
    <PopoverPrimitive.Description data-slot="popover-description" {...props} />
  );
}

function PopoverClose(props: ComponentProps<typeof PopoverPrimitive.Close>) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />;
}

export const Popover = {
  Root: PopoverRoot,
  Trigger: PopoverTrigger,
  Content: PopoverContent,
  Title: PopoverTitle,
  Description: PopoverDescription,
  Close: PopoverClose,
} as const;

export type { PopoverContentProps };
