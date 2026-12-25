"use client";

import { type ReactNode, useEffect, useRef } from "react";

import styles from "./HoverGround.module.css";

import { cn } from "@/lib/utils";

const ITEM = "[data-listing]";

/**
 * One hover ground that glides between the rows inside it, instead of each
 * row lighting up on its own. Rows mark themselves with `data-listing`; the
 * ground glides after the pointer, jumps to keyboard focus without
 * travelling, and fades out when neither is on a row or the list resizes.
 * Rows stay server-rendered: this only wraps them. With reduced motion the
 * ground moves without travelling.
 */
export function HoverGround({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = root.current;
    const ground = mark.current;
    if (!host || !ground) {
      return undefined;
    }
    const release = () => {
      host.removeAttribute("data-grounded");
      host.removeAttribute("data-glide");
    };
    const place = (target: EventTarget | null, glide: boolean) => {
      const item =
        target instanceof Element ? target.closest<HTMLElement>(ITEM) : null;
      if (!item || !host.contains(item)) {
        release();
        return;
      }
      const outer = host.getBoundingClientRect();
      const box = item.getBoundingClientRect();
      // On the ground, never the host: custom properties inherit, so writing
      // them on the host restyles every element in the list.
      ground.style.setProperty("--ground-x", `${box.left - outer.left}px`);
      ground.style.setProperty("--ground-y", `${box.top - outer.top}px`);
      ground.style.setProperty("--ground-w", `${box.width}px`);
      ground.style.setProperty("--ground-h", `${box.height}px`);
      // The ground takes its row's own curve, so it stays concentric with
      // whatever surface the rows sit on.
      const radius = window.getComputedStyle(item).borderTopLeftRadius;
      if (radius && radius !== "0px") {
        ground.style.setProperty("--radius-hovered", radius);
      } else {
        ground.style.removeProperty("--radius-hovered");
      }
      if (glide && host.hasAttribute("data-grounded")) {
        host.setAttribute("data-glide", "");
      } else {
        host.removeAttribute("data-glide");
      }
      host.setAttribute("data-grounded", "");
    };
    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        place(event.target, true);
      }
    };
    const onFocusIn = (event: FocusEvent) => place(event.target, false);
    const onFocusOut = (event: FocusEvent) => {
      if (!host.contains(event.relatedTarget as Node | null)) {
        release();
      }
    };
    host.addEventListener("pointerover", onPointerOver);
    host.addEventListener("pointerleave", release);
    host.addEventListener("focusin", onFocusIn);
    host.addEventListener("focusout", onFocusOut);
    // A resize moves the rows out from under a placed ground.
    // jsdom has no ResizeObserver; every supported browser does.
    const resize =
      "ResizeObserver" in window ? new ResizeObserver(release) : undefined;
    resize?.observe(host);
    return () => {
      resize?.disconnect();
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
      <span ref={mark} aria-hidden className={styles["ground"]} />
      {children}
    </div>
  );
}
