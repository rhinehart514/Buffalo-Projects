"use client";

import { type CSSProperties, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * AnchoredPopover — a top-layer popover positioned by the browser, not by
 * JavaScript. Uses the native popover attribute (light dismiss + Esc for
 * free) and CSS anchor positioning (Baseline Jan 2026) for placement;
 * where anchor positioning is missing the panel falls back to the UA's
 * centered placement, which still reads as a small dialog.
 *
 * For lightweight inspect-on-demand panels (field annotations, cell
 * details). Menus with selection state stay on DropdownMenu (Radix).
 */
export interface AnchoredPopoverProps {
  /** Unique per page — ties trigger to panel and names the CSS anchor. */
  id: string;
  /** Trigger content; rendered inside a real <button>. */
  trigger: ReactNode;
  children: ReactNode;
  triggerClassName?: string;
  className?: string;
  /** Accessible label for icon-only triggers. */
  triggerAriaLabel?: string;
  /** Accessible label for the panel (it has `role="dialog"`). */
  panelAriaLabel?: string;
}

export function AnchoredPopover({
  id,
  trigger,
  children,
  triggerClassName,
  className,
  triggerAriaLabel,
  panelAriaLabel,
}: AnchoredPopoverProps) {
  const anchorName = `--anchor-${id}`;

  return (
    <>
      <button
        type="button"
        aria-label={triggerAriaLabel}
        className={cn("focus-blue", triggerClassName)}
        style={{ anchorName } as CSSProperties}
        popoverTarget={id}
      >
        {trigger}
      </button>
      <div
        id={id}
        role="dialog"
        aria-label={panelAriaLabel ?? triggerAriaLabel}
        className={cn("anchored-popover", className)}
        style={{ positionAnchor: anchorName } as CSSProperties}
        popover="auto"
      >
        {children}
      </div>
    </>
  );
}
