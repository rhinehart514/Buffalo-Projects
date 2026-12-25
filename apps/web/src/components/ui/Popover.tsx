"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { m, useReducedMotion } from "motion/react";
import { createContext, use, useId } from "react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * The compound popover is the behavior boundary for feature-owned contextual
 * layers. Base UI owns positioning, dismissal, focus, and popup semantics.
 */
const MorphContext = createContext<string | null>(null);

// Shared-layout surface continuity from 21st.dev / Motion Primitives' morphing
// popover. Base UI retains focus, dismissal, positioning and keyboard behavior.
function PopoverRoot({
  morph = false,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Root> & { morph?: boolean }) {
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <MorphContext value={morph && !reduce ? id : null}>
      <PopoverPrimitive.Root data-slot="popover" {...props} />
    </MorphContext>
  );
}

function PopoverTrigger(
  props: ComponentProps<typeof PopoverPrimitive.Trigger>,
) {
  const morphId = use(MorphContext);
  const trigger = (
    <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
  );
  return morphId ? (
    <div className="ui-popover-origin">
      <m.span
        aria-hidden="true"
        layoutId={`popover-surface-${morphId}`}
        className="ui-popover-shape"
        // Motion corrects shared-layout corners only from an inline radius;
        // 16px matches the popover radius in component-foundation.css.
        style={{ borderRadius: 16 }}
        transition={{ type: "spring", stiffness: 420, damping: 38, mass: 0.7 }}
      />
      {trigger}
    </div>
  ) : (
    trigger
  );
}

type PopoverPositionerProps = ComponentProps<
  typeof PopoverPrimitive.Positioner
>;

interface PopoverContentProps extends ComponentProps<
  typeof PopoverPrimitive.Popup
> {
  /** `tip`: a small reading popover (evidence under a number), 12px in. */
  size?: "default" | "tip";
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
  size = "default",
  children,
  ...popupProps
}: PopoverContentProps) {
  const morphId = use(MorphContext);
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
        <PopoverPrimitive.Popup
          data-slot="popover-popup"
          data-size={size === "tip" ? "tip" : undefined}
          data-morph={morphId ? "true" : undefined}
          render={
            morphId ? (
              <m.div
                layoutId={`popover-surface-${morphId}`}
                style={{ borderRadius: 16 }}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 38,
                  mass: 0.7,
                }}
              />
            ) : undefined
          }
          {...popupProps}
        >
          {morphId ? <m.div layout="position">{children}</m.div> : children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

/** `srOnly` names the popover for screen readers when its content needs no title. */
function PopoverTitle({
  srOnly,
  className,
  ...props
}: Omit<ComponentProps<typeof PopoverPrimitive.Title>, "className"> & {
  className?: string;
  srOnly?: boolean;
}) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={srOnly ? "sr-only" : className}
      {...props}
    />
  );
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
