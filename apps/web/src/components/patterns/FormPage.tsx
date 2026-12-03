import type { ReactNode } from "react";

import styles from "./FormPage.module.css";

import { cn } from "@/lib/utils";

/**
 * The Form layout (Library: Pages · Form): one task in one column. An
 * optional step count with its bar, a display heading, the lede, then the
 * fields and one primary action. Without `title` it is the frame alone, for
 * a form that still draws its own heading inside it. `wide` is for a task
 * whose fields need a second column, such as registering a space.
 */
export function FormPage({
  step,
  title,
  lede,
  wide = false,
  role,
  children,
}: {
  /** Where this task is in its sequence: "Step 1 of 3". */
  step?: { readonly at: number; readonly of: number } | undefined;
  title?: ReactNode;
  lede?: ReactNode;
  wide?: boolean;
  role?: "main" | "region" | undefined;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(styles["page"], "bp-system")}
      data-layout="form"
      data-wide={wide ? "" : undefined}
      role={role}
    >
      <div className={styles["column"]}>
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
        {title ? <h1 className={styles["title"]}>{title}</h1> : null}
        {lede ? <div className={styles["lede"]}>{lede}</div> : null}
        <div className={styles["body"]} data-framed={title ? "" : undefined}>
          {children}
        </div>
      </div>
    </div>
  );
}
