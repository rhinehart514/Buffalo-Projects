import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import styles from "./Plate.module.css";

import { cn } from "@/lib/utils";

/**
 * `paper` is the resting plate. `raised` sits nearer the reader and marks the
 * one thing that is theirs to act on. `ink` is an agent's work or the ground.
 */
export type PlateTone = "paper" | "raised" | "ink";

type PlateProps<T extends ElementType> = {
  as?: T;
  tone?: PlateTone;
  children: ReactNode;
  className?: string;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children" | "className">;

/** A filled region of a surface. Plates meet at seams; they carry no border. */
export function Plate<T extends ElementType = "section">({
  as,
  tone = "paper",
  children,
  className,
  ...props
}: PlateProps<T>) {
  const Component: ElementType = as ?? "section";
  return (
    <Component
      data-slot="plate"
      data-tone={tone}
      className={cn(styles["plate"], styles[tone], className)}
      {...props}
    >
      {children}
    </Component>
  );
}
