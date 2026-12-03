import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The Form layout: one task in one focused column on the canvas, with
 * nothing around it. Sign-in, claims, invites and every other page that asks
 * one thing of a person render it.
 */
export function FormPage({
  children,
  fineprint,
  align = "center",
  maxWidth = 400,
}: {
  children: ReactNode;
  /** Small print under the column: terms, where to get help. */
  fineprint?: ReactNode;
  /** "top" for a long form that should not jump as it grows. */
  align?: "center" | "top";
  maxWidth?: number;
}) {
  return (
    <div
      data-slot="form-page"
      className={cn(
        "relative flex min-h-dvh flex-col items-center overflow-x-hidden bg-canvas px-6 pt-6 pb-6 text-ink",
        align === "top" ? "justify-start" : "justify-center",
      )}
    >
      <div
        data-slot="form-page-column"
        className="relative z-10 w-full"
        style={{ maxWidth }}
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
