import type { ReactNode } from "react";

import styles from "./FormPage.module.css";

import { PageCover, PageSheet } from "@/components/patterns/PageHead";
import { cn } from "@/lib/utils";

const WIDTH = {
  narrow: "max-w-modal",
  default: "max-w-prose",
  wide: "max-w-reading",
} as const;

/**
 * The Form layout: one task. Its cover asks the question; the sheet holds one
 * column, on the cover's own left edge, with nothing beside it. Sign-in,
 * claims, invites and every other page that asks one thing of a person render
 * it. A form that renders its own heading has no cover and centres on the
 * sheet.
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
  const progress = step ? <FormStep {...step} /> : null;
  const body = (
    <>
      <div data-slot="form-page-column" className={cn("w-full", column)}>
        {title ? null : progress}
        {children}
      </div>
      {fineprint ? (
        <div className={cn("mt-4 w-full", !title && "text-center", column)}>
          {fineprint}
        </div>
      ) : null}
    </>
  );
  return (
    <div
      data-slot="form-page"
      data-layout="form"
      role={role}
      className={cn(styles["page"], "bp-system")}
    >
      {title ? (
        <>
          <PageCover title={title} summary={lede ?? summary} eyebrow={progress}>
            {lede && summary ? summary : null}
          </PageCover>
          <PageSheet className={styles["sheet"]}>{body}</PageSheet>
        </>
      ) : (
        <div
          className={cn(
            styles["alone"],
            align === "top" ? "justify-start" : "justify-center",
          )}
        >
          {body}
        </div>
      )}
    </div>
  );
}

function FormStep({ at, of }: { at: number; of: number }) {
  return (
    <div className={styles["step"]}>
      <div
        className={styles["bar"]}
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={of}
        aria-valuenow={at}
        aria-label={`Step ${at} of ${of}`}
      >
        <span style={{ width: `${(at / of) * 100}%` }} />
      </div>
      <p>
        Step {at} of {of}
      </p>
    </div>
  );
}
