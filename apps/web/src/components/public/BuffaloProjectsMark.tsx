import styles from "./BuffaloProjectsMark.module.css";

import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { cn } from "@/lib/utils";

/** The brand in a top bar or footer: the dot rocket on its tile. */
export function BuffaloProjectsMark({ className }: { className?: string }) {
  return <BuffaloMark className={cn(styles["rocket"], className)} />;
}
