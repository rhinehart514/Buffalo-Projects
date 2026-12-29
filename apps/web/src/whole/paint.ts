import type { CSSProperties } from "react";

/** A colour from the foundations, for a canvas that cannot read CSS. */
export const paint = (name: `--${string}`): string =>
  window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();

/** Custom properties as an inline style: `vars({ "--w": "40%" })`. */
export const vars = (of: Record<`--${string}`, string>): CSSProperties => of;
