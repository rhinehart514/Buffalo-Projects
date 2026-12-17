import type { ReactNode } from "react";

import styles from "./EventItem.module.css";

import { Link } from "@/components/common/Link";
import { Check, Clock, Pencil, X } from "@/icons";

export type EventItemStatus =
  | { readonly kind: "host"; readonly by: string }
  | { readonly kind: "going" }
  | { readonly kind: "booked"; readonly time: string }
  | { readonly kind: "cancelled" }
  | { readonly kind: "happened"; readonly went?: number | undefined };

function StatusLine({ status }: { status: EventItemStatus }) {
  switch (status.kind) {
    case "host":
      return (
        <span className={styles["status"]}>
          <Pencil size={12} aria-hidden />
          {status.by}
        </span>
      );
    case "going":
      return (
        <span className={styles["status"]}>
          <Check size={12} aria-hidden />
          Going
        </span>
      );
    case "booked":
      return (
        <span className={styles["status"]}>
          <Check size={12} aria-hidden />
          Booked {status.time}
        </span>
      );
    case "cancelled":
      return (
        <span className={styles["status"]} data-tone="error">
          <X size={12} aria-hidden />
          Cancelled by host
        </span>
      );
    case "happened":
      return (
        <span className={styles["status"]} data-tone="past">
          <Clock size={12} aria-hidden />
          Happened
          {status.went === undefined ? null : ` · ${status.went} went`}
        </span>
      );
  }
}

/**
 * One event in a day's column (the canvas's EventItem, 12/17): its time in
 * mono over its name, and at most one status line: who hosts it, Going,
 * Booked, Cancelled by host (red) or Happened (grey). `picked` outlines it
 * in blue on its tint while it is open beside the list; a past or
 * cancelled one reads quieter. The whole item opens `href`.
 */
export function EventItem({
  href,
  time,
  title,
  status,
  picked = false,
}: {
  href: string;
  time: string;
  title: ReactNode;
  status?: EventItemStatus | undefined;
  picked?: boolean;
}) {
  return (
    <Link
      href={href}
      className={styles["item"]}
      aria-current={picked ? "true" : undefined}
      data-past={
        status?.kind === "happened" || status?.kind === "cancelled"
          ? ""
          : undefined
      }
    >
      <span className={styles["time"]}>{time}</span>
      <span className={styles["title"]}>{title}</span>
      {status ? <StatusLine status={status} /> : null}
    </Link>
  );
}

/** An EventItem while its day loads: two still bars. */
export function EventItemLoading() {
  return (
    <span className={styles["loading"]} aria-hidden>
      <span />
      <span />
    </span>
  );
}
