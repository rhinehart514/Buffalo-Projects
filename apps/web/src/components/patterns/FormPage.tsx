import type { ReactNode } from "react";

import styles from "./FormPage.module.css";

import { PageHead } from "@/components/patterns/PageHead";
import { cn } from "@/lib/utils";

const WIDTH = {
  narrow: "max-w-modal",
  default: "max-w-prose",
  wide: "max-w-reading",
} as const;

/**
 * The Form layout: one task in one column on the canvas, with no box around
 * it and nothing beside it. Sign-in, claims, invites and every other page
 * that asks one thing of a person render it. The only centred column. An
 * optional step count with its bar sits above the title.
 */
export function FormPage({
  children,
  step,
  title,
  summary,
  lede,
  fineprint,
  align = "center",
  width,
  wide = false,
  role,
}: {
  children: ReactNode;
  /** Where this task is in its sequence: "Step 1 of 3". */
  step?: { readonly at: number; readonly of: number } | undefined;
  /** The page's title, as every layout sets it. Leave it out when the form
   * renders its own heading. */
  title?: ReactNode;
  /** One line under the title. */
  summary?: ReactNode;
  /** A short paragraph under the title, when one line is not enough. */
  lede?: ReactNode;
  /** Small print under the column: terms, where to get help. */
  fineprint?: ReactNode;
  /** "top" for a long form that should not jump as it grows. */
  align?: "center" | "top";
  /** narrow 480 for one or two fields, default 680, wide 1000 for a form
   * with a preview or two columns beside it. */
  width?: keyof typeof WIDTH;
  /** The same as width "wide". */
  wide?: boolean;
  role?: "main" | "region" | undefined;
}) {
  const column = WIDTH[width ?? (wide ? "wide" : "default")];
  return (
    <div
      data-slot="form-page"
      data-layout="form"
      role={role}
      className={cn(
        styles["page"],
        "bp-system",
        align === "top" ? "justify-start" : "justify-center",
      )}
    >
      <div data-slot="form-page-column" className={cn("w-full", column)}>
        {step ? (
          <div className={styles["step"]}>
            <div
              className={styles["bar"]}
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={step.of}
              aria-valuenow={step.at}
              aria-label={`Step ${step.at} of ${step.of}`}
            >
              <span style={{ width: `${(step.at / step.of) * 100}%` }} />
            </div>
            <p>
              Step {step.at} of {step.of}
            </p>
          </div>
        ) : null}
        {title ? (
          <PageHead className="mb-8" title={title} summary={summary}>
            {lede ? <div className={styles["lede"]}>{lede}</div> : null}
          </PageHead>
        ) : null}
        {children}
      </div>
      {fineprint ? (
        <div className={cn("mt-4 w-full text-center", column)}>{fineprint}</div>
      ) : null}
    </div>
  );
}
