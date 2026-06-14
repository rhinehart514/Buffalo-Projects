/**
 * RowGroup — a collapsible list group for dense telemetry lists.
 *
 * A header (label + count + chevron) over a stack of `Row`s. Distinct from
 * `Section` (a page-level band): RowGroup is a *list group* inside a panel,
 * for folding sources, milestones, or matched opportunities open and shut.
 *
 * Motion is calm — the body height/opacity settles open and closed over the
 * `move` timing, the chevron rotates, and there is no bounce. Under
 * `prefers-reduced-motion` the open/close is instant (no height animation).
 * Keyboard-accessible: the header is a real <button> with `aria-expanded`
 * and `aria-controls`, so it toggles on Enter/Space and is reachable by Tab.
 */

"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { DURATION, EASE } from "@/lib/animations";
import { cn } from "@/lib/utils";

export interface RowGroupProps {
  /** Group label, shown in the header. */
  label: ReactNode;
  /** Optional count shown beside the label (e.g. number of rows). */
  count?: number;
  /** The `Row`s (or any list content) the group wraps. */
  children: ReactNode;
  /** Uncontrolled initial open state. Defaults to open. */
  defaultOpen?: boolean;
  /** Controlled open state. When set, `onOpenChange` drives toggling. */
  open?: boolean;
  /** Fires with the next open state when the header is toggled. */
  onOpenChange?: (open: boolean) => void;
  /** Right-aligned header slot (e.g. a quiet action). */
  headerAction?: ReactNode;
  className?: string;
}

export function RowGroup({
  label,
  count,
  children,
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
  headerAction,
  className,
}: RowGroupProps) {
  const reduced = useReducedMotion();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const bodyId = useId();

  const toggle = () => {
    const next = !open;
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <div
      data-slot="row-group"
      data-state={open ? "open" : "closed"}
      className={cn("min-w-0", className)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={toggle}
        className={cn(
          "group/row-group flex w-full items-center gap-2 px-3 py-2 text-left",
          "transition-colors hover:bg-muted/30 focus-blue",
        )}
      >
        <ChevronRight
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-foreground-tertiary",
            "transition-transform duration-200 ease-out motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
        <span className="eyebrow-strong">{label}</span>
        {typeof count === "number" && (
          <span className="text-xs font-medium tabular-nums text-foreground-tertiary">
            {count}
          </span>
        )}
        {headerAction && (
          <span className="ml-auto shrink-0">{headerAction}</span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <m.div
            id={bodyId}
            role="region"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: DURATION.move, ease: EASE.inOut }}
            className="overflow-hidden"
          >
            <div className="min-w-0">{children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
