"use client";

/**
 * ConfirmButton - an action that can't be undone, asked twice in place: the
 * first press turns it into the real move and a way to keep things as they
 * are. Escape keeps them, and goes no further.
 */

import { useEffect, useRef, useState } from "react";

import { Button } from "./Button";
import styles from "./ConfirmButton.module.css";

export function ConfirmButton({
  label,
  confirm,
  keep = "Keep",
  busy,
  size = "small",
  onConfirm,
}: {
  label: string;
  /** The second press, saying exactly what happens. */
  confirm: string;
  keep?: string;
  busy?: boolean | undefined;
  /** Small in a line of text; regular beside other moves. */
  size?: "small" | "regular";
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const sure = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const confirmBox = useRef<HTMLSpanElement>(null);
  // Escape keeps things as they are, and goes no further.
  useEffect(() => {
    const node = confirmBox.current;
    if (!asking || !node) {
      return undefined;
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setAsking(false);
      }
    };
    node.addEventListener("keydown", onKey);
    return () => node.removeEventListener("keydown", onKey);
  }, [asking]);
  useEffect(() => {
    if (asking) {
      asked.current = true;
      sure.current?.focus();
    } else if (asked.current) {
      first.current?.focus();
    }
  }, [asking]);
  const buttonSize = size === "small" ? "sm" : "md";
  return asking ? (
    <span
      ref={confirmBox}
      data-slot="confirm-button"
      className={styles["confirm"]}
    >
      <Button
        ref={sure}
        variant="move-quiet"
        size={buttonSize}
        data-tone="bad"
        disabled={busy}
        onClick={onConfirm}
      >
        {confirm}
      </Button>
      <Button
        variant="move-quiet"
        size={buttonSize}
        onClick={() => setAsking(false)}
      >
        {keep}
      </Button>
    </span>
  ) : (
    <Button
      ref={first}
      variant="move-quiet"
      size={buttonSize}
      disabled={busy}
      onClick={() => setAsking(true)}
    >
      {label}
    </Button>
  );
}
