"use client";

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type AnimatedIconProps = Omit<ComponentProps<"svg">, "color"> & {
  size?: number | string;
};

const stateTransition =
  "transition-[opacity,stroke-dashoffset,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-move)] motion-reduce:transition-none";

export function AnimatedActionStatusIcon({
  status,
  size = 16,
  className,
  ...props
}: AnimatedIconProps & { status: "pending" | "success" }) {
  const success = status === "success";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn(
        "overflow-visible",
        !success && "animate-spin motion-reduce:animate-none",
        className,
      )}
      style={{ width: size, height: size }}
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray={success ? undefined : "38 19"}
        className={cn(stateTransition, success ? "opacity-40" : "opacity-70")}
      />
      <path
        d="m7.8 12.2 2.75 2.75 5.8-6.1"
        pathLength="1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1"
        strokeDashoffset={success ? 0 : 1}
        className={cn(stateTransition, success ? "opacity-100" : "opacity-0")}
      />
    </svg>
  );
}

export function AnimatedCopyIcon({
  copied,
  size = 16,
  className,
  ...props
}: AnimatedIconProps & { copied: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={{ width: size, height: size }}
      {...props}
    >
      <rect
        x="7"
        y="5"
        width="12"
        height="14"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
        className={cn(stateTransition, copied ? "opacity-40" : "opacity-100")}
      />
      <path
        d="M5 9H4.75A1.75 1.75 0 0 0 3 10.75v8.5C3 20.22 3.78 21 4.75 21h8.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        opacity=".42"
      />
      <path
        d="m10 12 2 2 4-4.25"
        pathLength="1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1"
        strokeDashoffset={copied ? 0 : 1}
        className={cn(stateTransition, copied ? "opacity-100" : "opacity-0")}
      />
      <g className={cn(stateTransition, copied ? "opacity-0" : "opacity-100")}>
        <path
          d="M10 10h6M10 13h4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function AnimatedDisclosureIcon({
  open,
  size = 16,
  className,
  ...props
}: AnimatedIconProps & { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn(
        stateTransition,
        open && "rotate-180 motion-reduce:rotate-0",
        className,
      )}
      style={{ width: size, height: size }}
      {...props}
    >
      <path
        d="m6.75 9.25 5.25 5.5 5.25-5.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
