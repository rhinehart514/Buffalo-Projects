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
 * that asks one thing of a person render it. The only centred column.
 */
export function FormPage({
  children,
  title,
  summary,
  fineprint,
  align = "center",
  width = "default",
}: {
  children: ReactNode;
  /** The page's title, as every layout sets it. Leave it out when the form
   * renders its own heading. */
  title?: ReactNode;
  /** One line under the title. */
  summary?: ReactNode;
  /** Small print under the column: terms, where to get help. */
  fineprint?: ReactNode;
  /** "top" for a long form that should not jump as it grows. */
  align?: "center" | "top";
  /** narrow 480 for one or two fields, default 680, wide 1000 for a form
   * with a preview or two columns beside it. */
  width?: keyof typeof WIDTH;
}) {
  return (
    <div
      data-slot="form-page"
      className={cn(
        styles["page"],
        align === "top" ? "justify-start" : "justify-center",
      )}
    >
      <div data-slot="form-page-column" className={cn("w-full", WIDTH[width])}>
        {title ? (
          <PageHead className="mb-8" title={title} summary={summary} />
        ) : null}
        {children}
      </div>
      {fineprint ? (
        <div className={cn("mt-4 w-full text-center", WIDTH[width])}>
          {fineprint}
        </div>
      ) : null}
    </div>
  );
}
