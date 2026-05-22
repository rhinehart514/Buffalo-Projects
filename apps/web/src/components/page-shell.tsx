"use client";

import { m } from "framer-motion";
import type { ReactNode } from "react";

import { slideUp, butterTransition } from "@/lib/animations";

type MaxWidth = "2xl" | "3xl" | "4xl" | "5xl" | "6xl";

const maxWidthClass: Record<MaxWidth, string> = {
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
};

interface PageShellProps {
  /** Page title shown as h1 */
  title: string;
  /** Optional subtitle below the title */
  subtitle?: ReactNode;
  /** Optional action element (link, button) aligned right of the header */
  action?: ReactNode;
  /** Max width of the content area. Defaults to "6xl" */
  maxWidth?: MaxWidth;
  /** Page content */
  children: ReactNode;
  /** Whether to hide the header entirely (e.g., for onboarding flows with their own header) */
  hideHeader?: boolean;
}

export function PageShell({
  title,
  subtitle,
  action,
  maxWidth = "6xl",
  children,
  hideHeader = false,
}: PageShellProps) {
  return (
    <div className="flex-1 text-foreground selection:bg-foreground/10">
      <div
        className={`mx-auto ${maxWidthClass[maxWidth]} px-6 py-8 md:px-8 md:py-10`}
      >
        {!hideHeader && (
          <m.div
            variants={slideUp}
            initial="initial"
            animate="animate"
            transition={butterTransition}
            className="mb-10 flex items-start justify-between gap-4"
          >
            <div>
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                {title}
              </h1>
              {subtitle && (
                <div className="mt-1.5 text-sm text-foreground-secondary">
                  {subtitle}
                </div>
              )}
            </div>
            {action && <div className="shrink-0 pt-1">{action}</div>}
          </m.div>
        )}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ ...butterTransition, delay: 0.1 }}
        >
          {children}
        </m.div>
      </div>
    </div>
  );
}
