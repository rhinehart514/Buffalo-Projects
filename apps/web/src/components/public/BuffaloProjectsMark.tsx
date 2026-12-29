"use client";

import styles from "./BuffaloProjectsMark.module.css";

import { useNavigationPending } from "@/components/common/navigationPending";
import { RocketMark } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * The brand in a top bar or footer: the rocket as one flat shape, in the
 * colour of the words beside it. With `signal`, it is the one loading signal
 * at the top of the shell: while a link's page is on the way it climbs and
 * settles (after a beat, so a quick move shows nothing) and rests when the
 * page lands. An agent's face is still the dot rocket, `BuffaloMark`.
 */
export function BuffaloProjectsMark({
  className,
  signal = false,
}: {
  className?: string;
  signal?: boolean;
}) {
  const pending = useNavigationPending();
  const loading = signal && pending;
  return (
    <span
      data-slot="brand-rocket"
      data-state={loading ? "working" : "idle"}
      className={cn(styles["rocket"], className)}
      aria-hidden="true"
    >
      <RocketMark s={28} />
    </span>
  );
}
