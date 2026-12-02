"use client";

import { type ReactNode, useEffect, useRef } from "react";

import styles from "./HoverGround.module.css";

import { cn } from "@/lib/utils";

const ITEM = "[data-listing]";

/**
 * One hover ground that glides between the rows inside it, instead of each
 * row lighting up on its own. Rows mark themselves with `data-listing`; the
 * ground follows the pointer and keyboard focus, and fades out when neither
 * is on a row. Rows stay server-rendered: this only wraps them. With reduced
 * motion the ground moves without travelling.
 */
export function HoverGround({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = root.current;
    if (!host) {
      return undefined;
    }
    const release = () => host.removeAttribute("data-grounded");
    const place = (target: EventTarget | null) => {
      const item =
        target instanceof Element ? target.closest<HTMLElement>(ITEM) : null;
      if (!item || !host.contains(item)) {
        release();
        return;
      }
      const outer = host.getBoundingClientRect();
      const box = item.getBoundingClientRect();
      host.style.setProperty("--ground-x", `${box.left - outer.left}px`);
      host.style.setProperty("--ground-y", `${box.top - outer.top}px`);
      host.style.setProperty("--ground-w", `${box.width}px`);
      host.style.setProperty("--ground-h", `${box.height}px`);
      host.setAttribute("data-grounded", "");
    };
    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        place(event.target);
      }
    };
    const onFocusIn = (event: FocusEvent) => place(event.target);
    const onFocusOut = (event: FocusEvent) => {
      if (!host.contains(event.relatedTarget as Node | null)) {
        release();
      }
    };
    host.addEventListener("pointerover", onPointerOver);
    host.addEventListener("pointerleave", release);
    host.addEventListener("focusin", onFocusIn);
    host.addEventListener("focusout", onFocusOut);
    return () => {
      host.removeEventListener("pointerover", onPointerOver);
      host.removeEventListener("pointerleave", release);
      host.removeEventListener("focusin", onFocusIn);
      host.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return (
    <div
      ref={root}
      data-slot="hover-ground"
      className={cn(styles["root"], className)}
    >
      <span aria-hidden className={styles["ground"]} />
      {children}
    </div>
  );
}
