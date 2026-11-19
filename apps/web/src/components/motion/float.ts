/** How a floating thing arrives and leaves: a short rise, a shorter fall. */
export const FLOAT = {
  initial: { opacity: 0, y: -6 },
  animate: { opacity: 1, y: 0 },
  // Leaving is shorter and smaller than arriving.
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.15, ease: "easeOut" },
  },
  // 180 ms: a panel is there when you look for it, and moves nothing under it.
  transition: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] },
} as const;
