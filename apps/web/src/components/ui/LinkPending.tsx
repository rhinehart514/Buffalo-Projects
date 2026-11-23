"use client";

/**
 * LinkPending — a tapped link's quiet "on its way" state.
 *
 * Place it inside a `next/link` `<Link>`. While that navigation is pending it
 * tints the nearest positioned ancestor (the row) and draws a thin line along
 * its foot that creeps forward. It is always rendered and only changes
 * opacity and scale, so nothing shifts. No spinner, no dots.
 *
 * The pending state shows only when the route was not already prefetched.
 */

import { useLinkStatus } from "next/link";

import styles from "./LinkPending.module.css";

import { cn } from "@/lib/utils";

export function LinkPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      data-slot="link-pending"
      data-pending={pending || undefined}
      className={cn(styles["mark"], className)}
    />
  );
}
