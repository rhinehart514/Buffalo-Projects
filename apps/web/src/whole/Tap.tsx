"use client";

import type { ComponentPropsWithRef } from "react";

import { cx } from "./cx";

import { Input } from "@/components/ui/Input";
import { Press } from "@/components/ui/Press";

type Named<T> = Omit<T, "className"> & {
  /** What it looks like, by this app's own names: "btn soft", "tool". */
  look?: string;
};

/** Anything pressed in the new app. Its looks live in whole.module.css. */
export function Tap({
  look = "",
  ...props
}: Named<ComponentPropsWithRef<"button">>) {
  return <Press {...props} className={cx(look)} />;
}

/** Anything typed into, drawn by the card or bar it sits in. */
export function Blank({
  look = "",
  ...props
}: Named<ComponentPropsWithRef<typeof Input>>) {
  return <Input {...props} variant="surface" className={cx(look)} />;
}
