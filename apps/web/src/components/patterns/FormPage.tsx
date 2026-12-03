import type { ReactNode } from "react";

import { vtStyle } from "@/lib/continuity";
import { cn } from "@/lib/utils";

/**
 * The Form layout: one task in one focused column on the canvas, with
 * nothing around it. Sign-in, claims, invites and every other page that asks
 * one thing of a person render it.
 */
export function FormPage({
  children,
  fineprint,
  cardClassName,
  align = "center",
  maxWidth = 400,
  variant = "card",
  vtName,
}: {
  children: ReactNode;
  /** Small print under the column: terms, where to get help. */
  fineprint?: ReactNode;
  /** Places the column; its look comes from what it holds. */
  cardClassName?: string;
  /** "top" for a long form that should not jump as it grows. */
  align?: "center" | "top";
  maxWidth?: number;
  /**
   * "card": the focused column (sign-in and short forms), on the canvas with
   * no box around it. "band": a wider open column for a longer task.
   */
  variant?: "card" | "band";
  /**
   * The shared view-transition name this column carries on the receiving
   * side, so the page it came from morphs into it. Only one element per page
   * may claim a name.
   */
  vtName?: string;
}) {
  const vt = vtName ? vtStyle(vtName) : undefined;
  return (
    <div
      data-slot="form-page"
      className={cn(
        "relative flex min-h-dvh flex-col items-center overflow-x-hidden bg-canvas px-6 pt-6 pb-6 text-ink",
        align === "top" ? "justify-start" : "justify-center",
      )}
    >
      <div
        data-slot={variant === "band" ? "form-page-band" : "form-page-column"}
        className={cn(
          "relative z-10 w-full",
          variant === "card" && cardClassName,
        )}
        style={{ maxWidth, ...vt }}
      >
        {children}
      </div>
      {fineprint ? (
        <div
          className="relative z-10 mt-4 w-full text-center"
          style={{ maxWidth }}
        >
          {fineprint}
        </div>
      ) : null}
    </div>
  );
}
