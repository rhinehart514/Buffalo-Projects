import { forwardRef } from "react";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import styles from "./SystemComposition.module.css";

import { cn } from "@/lib/utils";

type PolymorphicProps<T extends ElementType> = {
  as?: T;
  children: ReactNode;
  className?: string;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children" | "className">;

function Primitive<T extends ElementType>({
  as,
  children,
  className,
  primitive,
  ...props
}: PolymorphicProps<T> & { primitive: keyof typeof styles }) {
  const Component = as ?? "div";
  return (
    <Component className={cn(styles[primitive], className)} {...props}>
      {children}
    </Component>
  );
}

export function Field<T extends ElementType = "main">(
  props: PolymorphicProps<T>,
) {
  return (
    <Primitive as={(props.as ?? "main") as T} primitive="field" {...props} />
  );
}

export function Rail<T extends ElementType = "nav">(
  props: PolymorphicProps<T>,
) {
  return (
    <Primitive as={(props.as ?? "nav") as T} primitive="rail" {...props} />
  );
}

export function Frame<T extends ElementType = "section">(
  props: PolymorphicProps<T>,
) {
  return (
    <Primitive as={(props.as ?? "section") as T} primitive="frame" {...props} />
  );
}

export const Inspector = forwardRef<
  HTMLElement,
  ComponentPropsWithoutRef<"aside">
>(function Inspector({ children, className, ...props }, ref) {
  return (
    <aside ref={ref} className={cn(styles["inspector"], className)} {...props}>
      {children}
    </aside>
  );
});

export function Viewport<T extends ElementType = "div">(
  props: PolymorphicProps<T>,
) {
  return (
    <Primitive as={(props.as ?? "div") as T} primitive="viewport" {...props} />
  );
}

export function Inset<T extends ElementType = "div">(
  props: PolymorphicProps<T>,
) {
  return (
    <Primitive as={(props.as ?? "div") as T} primitive="inset" {...props} />
  );
}

export function Signal<T extends ElementType = "div">(
  props: PolymorphicProps<T>,
) {
  return (
    <Primitive as={(props.as ?? "div") as T} primitive="signal" {...props} />
  );
}
