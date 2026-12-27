"use client";

import type { ComponentPropsWithRef } from "react";

/**
 * A press with no look of its own, for a surface that draws every state
 * itself (a card you open, a row, a mark on a map). It never submits a form
 * unless it says so. An ordinary action is a Button.
 */
export function Press({
  type = "button",
  ...props
}: ComponentPropsWithRef<"button">) {
  return <button data-slot="press" type={type} {...props} />;
}
