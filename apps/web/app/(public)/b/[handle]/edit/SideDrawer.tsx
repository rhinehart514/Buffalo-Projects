"use client";

/**
 * SideDrawer — 480px right-side drawer for inline page editing.
 *
 * height, focus-trapped, ESC-to-close. The key differentiator for the
 * /edit page — every editable region opens a form here.
 */

import { Pencil, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui-next";
import { cn } from "@/lib/utils";

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function SideDrawer({
  open,
  onClose,
  title,
  children,
  footer,
}: SideDrawerProps) {
  const titleId = useRef(
    `drawer-title-${Math.random().toString(36).slice(2, 9)}`,
  ).current;
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  // ── Focus management + ESC to close ──────────────────────────────
  useEffect(() => {
    if (!open) {
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    // Focus first focusable element in drawer
    const first = drawerRef.current?.querySelector<HTMLElement>(
      'input, textarea, select, button, [tabindex]:not([tabindex="-1"])',
    );
    first?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <>
      {/* Scrim */}
      <Button
        type="button"
        aria-label="Close drawer"
        onClick={onClose}
        variant="ghost"
        size="md"
        className="fixed inset-0 z-40 h-auto w-auto rounded-none bg-background/72 p-0 transition-opacity duration-200 hover:bg-background/72"
      />

      {/* Drawer surface */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[480px] animate-[drawer-slide-in_200ms_ease-out] flex-col border-l border-border bg-card shadow-sm md:w-[480px]"
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-border px-8 pb-4 pt-8">
          <h2
            id={titleId}
            className="font-display text-base font-semibold text-foreground"
          >
            {title}
          </h2>
          <Button
            type="button"
            onClick={onClose}
            aria-label="Close"
            variant="ghost"
            size="icon-sm"
            className="text-foreground-secondary"
          >
            <X strokeWidth={1.5} />
          </Button>
        </header>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto px-8 py-6">{children}</div>

        {/* Footer */}
        {footer && (
          <footer className="border-t border-border px-8 py-6">{footer}</footer>
        )}
      </div>

      <style>{`
        @keyframes drawer-slide-in {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }
      `}</style>
    </>
  );
}

// ── EditChip ──────────────────────────────────────────────────────
// Hover-revealed pencil chip for editable regions.

interface EditChipProps {
  onClick: () => void;
  label?: string;
}

function EditChip({ onClick, label = "Edit" }: EditChipProps) {
  return (
    <Button
      type="button"
      onClick={onClick}
      variant="secondary"
      size="sm"
      className="absolute right-3 top-3 z-10 h-7 px-2.5 font-display text-[11px] uppercase tracking-wider text-foreground-secondary opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
    >
      <Pencil strokeWidth={1.5} />
      {label}
    </Button>
  );
}

// ── EditRegion ────────────────────────────────────────────────────
// Wraps an editable section with hover treatment + edit chip.

interface EditRegionProps {
  onEdit: () => void;
  label?: string;
  children: ReactNode;
  /** Inner className applied alongside the hover treatment */
  className?: string;
}

export function EditRegion({
  onEdit,
  label,
  children,
  className = "",
}: EditRegionProps) {
  return (
    <div
      className={cn(
        "group relative -m-3 rounded-card border border-transparent bg-transparent p-3 transition-colors duration-150 hover:border-border-hover hover:bg-muted",
        className,
      )}
    >
      <EditChip onClick={onEdit} label={label} />
      {children}
    </div>
  );
}
