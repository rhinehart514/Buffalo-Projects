"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import type { ComponentProps, ReactElement, ReactNode } from "react";

/**
 * A short name for a control, shown on pointer hover and keyboard focus.
 * Base UI owns timing, positioning and dismissal. A tooltip never carries the
 * only name: the control keeps its own aria-label, so touch and screen-reader
 * users lose nothing when the tooltip never opens.
 */

/** How long a pointer rests on a control before its name shows. */
const OPEN_DELAY_MS = 500;
/** After one tooltip closes, the next opens at once within this window. */
const WARM_WINDOW_MS = 600;

/**
 * One provider per surface tree. Once a tooltip has shown, moving to an
 * adjacent control shows its tooltip without waiting again.
 */
function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <TooltipPrimitive.Provider
      delay={OPEN_DELAY_MS}
      closeDelay={0}
      timeout={WARM_WINDOW_MS}
    >
      {children}
    </TooltipPrimitive.Provider>
  );
}

type PositionerProps = ComponentProps<typeof TooltipPrimitive.Positioner>;

interface TooltipProps {
  /** The words shown. Usually the control's aria-label, said shorter. */
  label: ReactNode;
  /** The control. It must accept a ref and forward props, as Button does. */
  children: ReactElement;
  side?: PositionerProps["side"];
  align?: PositionerProps["align"];
  sideOffset?: PositionerProps["sideOffset"];
  /** Keep the tooltip from opening, for example while a popover is open. */
  disabled?: boolean;
}

function TooltipLabel({
  label,
  children,
  side = "top",
  align = "center",
  sideOffset = 8,
  disabled = false,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Root disabled={disabled}>
      <TooltipPrimitive.Trigger data-slot="tooltip-trigger" render={children} />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner
          className="bp-system"
          data-slot="tooltip-positioner"
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
        >
          {/* The control already says this to assistive tech by its name. */}
          <TooltipPrimitive.Popup data-slot="tooltip-popup" aria-hidden>
            {label}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export const Tooltip = Object.assign(TooltipLabel, {
  Provider: TooltipProvider,
});

export type { TooltipProps };
