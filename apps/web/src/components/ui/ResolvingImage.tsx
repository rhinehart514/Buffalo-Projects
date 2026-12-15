"use client";

/**
 * ResolvingImage - a picture that arrives as halftone dots growing into the
 * photo instead of popping in. Until it has drawn, its box holds a quiet dot
 * fill; once it loads, a dot mask grows from points to the full picture over
 * `--duration-reveal`. A picture already drawn when the page wakes up (cached,
 * or loaded before hydration) is left alone. Styles: `img[data-resolve]` in
 * component-foundation.css.
 */

import { useCallback, type ComponentPropsWithoutRef, type Ref } from "react";

/**
 * The ref that makes any `<img>` (next/image included) resolve. It writes
 * `data-resolve` on the element itself, outside React, so the server's
 * markup and the first client render stay the same.
 */
export function useResolvingImage(): Ref<HTMLImageElement> {
  return useCallback((img: HTMLImageElement | null) => {
    if (!img || img.complete) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const clear = () => {
      delete img.dataset["resolve"];
      controller.abort();
    };
    img.dataset["resolve"] = "waiting";
    img.addEventListener(
      "load",
      () => {
        img.dataset["resolve"] = "in";
      },
      { signal },
    );
    img.addEventListener("error", clear, { signal });
    img.addEventListener("animationend", clear, { signal });
    return () => controller.abort();
  }, []);
}

export function ResolvingImage({
  alt,
  ...props
}: ComponentPropsWithoutRef<"img"> & { alt: string }) {
  const ref = useResolvingImage();
  return <img data-slot="resolving-image" {...props} ref={ref} alt={alt} />;
}
