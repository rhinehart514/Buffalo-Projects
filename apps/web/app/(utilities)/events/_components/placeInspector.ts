export interface InspectorPlacement {
  readonly side: "left" | "right";
  /** Where the page bar ends: the inspector's top sits under it. */
  readonly below: number;
}

interface Span {
  readonly left: number;
  readonly right: number;
}

function overlap(a: Span, b: Span): number {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
}

/**
 * Where the inspector floats: under the sticky page bar, so its head is never
 * hidden behind it, and against whichever edge covers less of the picked
 * card (the right edge when they tie, or when the screen cannot flip it).
 */
export function placeInspector({
  card,
  width,
  leftEdge,
  rightEdge,
  barBottom,
  canFlip,
}: {
  readonly card: Span | null;
  readonly width: number;
  /** Where the first day starts: the left-hand inspector's edge. */
  readonly leftEdge: number;
  /** Where the board ends: the right-hand inspector's edge. */
  readonly rightEdge: number;
  readonly barBottom: number;
  readonly canFlip: boolean;
}): InspectorPlacement {
  const below = Math.max(0, Math.round(barBottom));
  if (!card || !canFlip) {
    return { side: "right", below };
  }
  const onRight = overlap(card, { left: rightEdge - width, right: rightEdge });
  const onLeft = overlap(card, { left: leftEdge, right: leftEdge + width });
  return { side: onRight > onLeft ? "left" : "right", below };
}
