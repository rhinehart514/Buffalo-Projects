"use client";
import type { ComponentProps } from "react";
export function Button({
  status,
  variant: _variant,
  size: _size,
  children,
  ...props
}: ComponentProps<"button"> & {
  status?: "idle" | "pending" | "success";
  variant?: string;
  size?: string;
}) {
  return (
    <button
      {...props}
      type={props.type ?? "button"}
      disabled={props.disabled || status === "pending"}
      aria-busy={status === "pending" || undefined}
    >
      {children}
    </button>
  );
}
export function ButtonLink({
  variant: _variant,
  size: _size,
  ...props
}: ComponentProps<"a"> & { variant?: string; size?: string }) {
  return <a {...props} />;
}
export function Input(props: ComponentProps<"input">) {
  return <input {...props} />;
}
export function ArrowRight({
  size = 18,
  ...props
}: ComponentProps<"svg"> & { size?: number }) {
  return (
    <svg
      {...props}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M4 12h15m-6-6 6 6-6 6" />
    </svg>
  );
}
