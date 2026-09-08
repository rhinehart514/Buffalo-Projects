/**
 * Bento — the 2-D tile layout primitive.
 *
 * A flat responsive grid (`Bento`) of `BentoTile`s for inspectable content
 * objects. The caller owns which objects exist and what they mean.
 *
 * Rhythm comes from COLUMN spans, not row-span masonry. Row-span masonry looks
 * right in a screenshot and tears the moment one tile's real content runs taller
 * than its neighbour — the early-state failure the no-filler rule exists to
 * avoid. Tiles keep content-driven height and a shared min-height so sparse
 * content produces a smaller honest grid, never gaps or stretched dead space.
 *
 * Presentational only — the caller decides which tiles exist (a tile with
 * nothing real to say is simply not rendered) and how wide each one sits.
 */

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The grid. Two columns on phones, four from `lg`. `auto-rows-fr` keeps tiles
 * in a row the same height (the bento "card wall" look) while each row sizes to
 * its tallest real content.
 */
export function Bento({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="bento"
      className={cn(
        // Rows size to their tallest real content (not a forced global
        // height); same-row tiles match via the default stretch alignment.
        // `dense` backfills interior holes with later small tiles so the wall
        // packs tight (a trailing ragged edge is normal bento, interior gaps
        // are not).
        "grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6 [grid-auto-flow:dense] [grid-auto-rows:minmax(10.5rem,auto)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

const bentoTileVariants = cva(
  // The expressive register: tiles are OBJECTS, not telemetry cards. A quiet
  // hairline and one restrained depth step keep the object legible without
  // making a wall of cards float. Column spans are LITERAL classes so Tailwind
  // keeps them.
  "flex min-h-[10.5rem] flex-col overflow-hidden rounded-control border border-border",
  {
    variants: {
      // How many of the 4 columns this tile occupies at `lg`. Everything is
      // single-column on phones except wider spans, which break to full width.
      span: {
        1: "",
        2: "col-span-2 lg:col-span-2",
        3: "col-span-2 lg:col-span-3",
        4: "col-span-2 lg:col-span-4",
      },
      // Taller tiles (featured work, the portrait) earn real vertical room.
      tall: {
        true: "min-h-[22rem]",
        false: "",
      },
      tone: {
        // Standard tile. The inset highlight is enough to separate resting
        // content; the one-pixel interactive response below supplies the only
        // additional lift.
        panel:
          "bg-card [box-shadow:inset_0_1px_0_0_var(--bp-surface-highlight),var(--bp-shadow-control)]",
        // The strongest object (featured work) earns one slightly clearer
        // resting edge, not a large ambient shadow.
        raised:
          "bg-card [box-shadow:inset_0_1px_0_0_var(--bp-surface-highlight),var(--bp-shadow-hover)]",
        // The bold high-contrast tile — the page's visual signature (the
        // inverted twin). Uses the system's own inversion tokens
        // (foreground ink / background paper) so it stays a bold inverted
        // object in BOTH themes. Color from contrast, never a gradient.
        dark: "bg-foreground text-background shadow-[var(--bp-shadow-control)]",
        // Image / media tile — the artifact fills it; depth, no inner padding.
        media: "bg-muted shadow-[var(--bp-shadow-control)]",
        // No chrome at all — caller owns the full surface.
        bare: "border-0 shadow-none",
      },
      padding: {
        none: "p-0",
        sm: "p-6",
        md: "p-6",
        lg: "p-6",
      },
      // Tactile lift: one pixel is enough to acknowledge a pointer. The tile
      // rests still until interaction and returns immediately on press.
      interactive: {
        // The one focus-ring law: `--ring/45` (the `.focus-ring` tier for
        // large lift objects). Active press settles the tile back down so the
        // pointer-down reads as a real, momentary depression.
        true: "group cursor-pointer transition-[transform,box-shadow,border-color] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] hover:-translate-y-px hover:shadow-[var(--bp-shadow-hover)] active:translate-y-0 active:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        false: "",
      },
    },
    defaultVariants: {
      span: 1,
      tall: false,
      tone: "panel",
      padding: "md",
      interactive: false,
    },
  },
);

type BentoTileProps<T extends ElementType> = {
  as?: T;
  [dataAttribute: `data-${string}`]: string | number | boolean | undefined;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children" | "color"> &
  VariantProps<typeof bentoTileVariants>;

export function BentoTile<T extends ElementType = "div">({
  as,
  span,
  tall,
  tone,
  padding,
  interactive,
  className,
  children,
  ...props
}: BentoTileProps<T>) {
  const Component = as ?? "div";
  return (
    <Component
      data-slot="bento-tile"
      className={cn(
        bentoTileVariants({ span, tall, tone, padding, interactive }),
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export { bentoTileVariants };
