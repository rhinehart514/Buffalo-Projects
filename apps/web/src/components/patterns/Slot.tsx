import styles from "./Slot.module.css";

import { Button, type ButtonProps } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/**
 * One bookable time, as a small mono button (the canvas's Slot, 12/17):
 * at rest a hairline, `picked` blue on its tint, `taken` says "taken" and
 * can't be pressed, `disabled` greys it. Several sit in a row in a
 * `role="radiogroup"` the caller owns; the slot is its `role="radio"`.
 */
export function Slot({
  picked = false,
  taken = false,
  className,
  children,
  ...props
}: Omit<ButtonProps, "role" | "aria-checked" | "variant" | "size"> & {
  picked?: boolean;
  /** Someone else has it: shows "taken" and can't be pressed. */
  taken?: boolean;
}) {
  return (
    <Button
      {...props}
      variant="surface"
      size="content"
      type="button"
      role="radio"
      aria-checked={picked}
      data-picked={picked ? "" : undefined}
      data-taken={taken ? "" : undefined}
      disabled={taken || props.disabled}
      className={cn(styles["slot"], className)}
    >
      {taken ? (
        <>
          <span aria-hidden>taken</span>
          <span className="sr-only">{children}, taken</span>
        </>
      ) : (
        children
      )}
    </Button>
  );
}
