"use client";

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type AnimatedIconProps = Omit<ComponentProps<"svg">, "color"> & {
  size?: number | string;
};

const stateTransition =
  "transition-[opacity,stroke-dashoffset,transform] duration-[var(--duration-micro)] ease-[var(--ease-out)] motion-reduce:transition-none";

export function AnimatedActionStatusIcon({
  status,
  size = 16,
  className,
  ...props
}: AnimatedIconProps & { status: "pending" | "success" }) {
  const success = status === "success";

  // Strokes are 1.5 on the 24 grid, Phosphor regular's weight at any size.
  // The spin runs on a wrapper so the browser can composite it; the svg stays
  // mounted across states so the check still draws in.
  return (
    <span
      className={cn(
        "inline-flex",
        !success && "animate-spin motion-reduce:animate-none",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={cn("overflow-visible", className)}
        style={{ width: size, height: size }}
        {...props}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={success ? undefined : "38 19"}
          className={cn(stateTransition, success ? "opacity-40" : "opacity-70")}
        />
        <path
          d="m7.8 12.2 2.75 2.75 5.8-6.1"
          pathLength="1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1"
          strokeDashoffset={success ? 0 : 1}
          className={cn(stateTransition, success ? "opacity-100" : "opacity-0")}
        />
      </svg>
    </span>
  );
}
