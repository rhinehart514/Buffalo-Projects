"use client";

import styles from "./BuffaloProjectsMark.module.css";

import { useNavigationPending } from "@/components/common/navigationPending";
import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { cn } from "@/lib/utils";

/**
 * The brand in a top bar or footer: the dot rocket on its tile. With
 * `signal`, it is the one loading signal at the top of the shell: while a
 * link's page is on the way its flames fire (after a beat, so a quick move
 * shows nothing), and they settle when the page lands.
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
    <BuffaloMark
      className={cn(styles["rocket"], className)}
      state={loading ? "working" : "idle"}
    />
  );
}
