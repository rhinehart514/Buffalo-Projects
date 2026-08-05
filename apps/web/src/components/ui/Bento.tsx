/**
 * Bento — the 2-D tile layout primitive.
 *
 * The record's public page reads as a bento of inspectable tiles (identity,
 * featured work, cadence, vouch, agent-readable), not a single editorial
 * column. This is the layout primitive that arrangement is built on: a flat
 * responsive grid (`Bento`) of `BentoTile`s that each compose on `Surface`, so
 * the hairline-border / no-shadow / no-glass language carries through.
 *
 * Rhythm comes from COLUMN spans, not row-span masonry. Row-span masonry looks
 * right in a screenshot and tears the moment one tile's real content runs taller
 * than its neighbour — the early-state failure the no-filler rule exists to
 * avoid. Tiles keep content-driven height and a shared min-height so a sparse
 * record gets a smaller honest grid, never gaps or stretched dead space.
 *
 * Presentational only — the caller decides which tiles exist (a tile with
 * nothing real to say is simply not rendered) and how wide each one sits.
 */

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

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
        "grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5 [grid-auto-flow:dense] [grid-auto-rows:minmax(10.5rem,auto)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

const bentoTileVariants = cva(
  // The expressive register: tiles are OBJECTS, not telemetry cards. Depth
  // comes from a soft layered shadow (not a hairline border), the radius is
  // generous, and content — photos, the work's own color — carries the page.
  // A near-invisible border keeps definition on dark backgrounds where a shadow
  // alone disappears. Column spans are LITERAL classes so Tailwind keeps them.
  "flex min-h-[10.5rem] flex-col overflow-hidden rounded-[1.25rem] border border-black/[0.05] dark:border-white/[0.06]",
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
        // Standard tile. Depth on DARK comes from a fill a step above the
        // canvas plus an inset top highlight (the Linear/Sentry technique) —
        // not a drop shadow, which is invisible on near-black. On light, the
        // same stack reads as a soft lifted card.
        panel:
          "bg-card shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.05),0_14px_38px_-16px_rgba(0,0,0,0.55)]",
        // The strongest object (featured work) sits a touch higher.
        raised:
          "bg-card shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_2px_4px_rgba(0,0,0,0.06),0_20px_52px_-18px_rgba(0,0,0,0.6)]",
        // The bold high-contrast tile — the page's visual signature (the
        // agent-readable twin). Uses the system's own inversion tokens
        // (foreground ink / background paper) so it stays a bold inverted
        // object in BOTH themes. Color from contrast, never a gradient.
        dark: "bg-foreground text-background shadow-[0_2px_4px_rgba(0,0,0,0.10),0_18px_48px_-16px_rgba(0,0,0,0.45)]",
        // Image / media tile — the artifact fills it; depth, no inner padding.
        media:
          "bg-muted shadow-[0_2px_4px_rgba(0,0,0,0.05),0_18px_48px_-18px_rgba(0,0,0,0.55)]",
        // No chrome at all — caller owns the full surface.
        bare: "border-0 shadow-none",
      },
      padding: {
        none: "p-0",
        sm: "p-5",
        md: "p-6",
        lg: "p-7",
      },
      // Tactile lift: the tile rises and its shadow deepens on hover — a real
      // response to the pointer, settling on a clean ease (no bounce, no loop).
      interactive: {
        // The one focus-ring law: `--ring/45` (the `.focus-ring` tier for
        // large lift objects). Active press settles the tile back down so the
        // pointer-down reads as a real, momentary depression.
        true: "group cursor-pointer transition-[transform,box-shadow] duration-200 ease-out will-change-transform hover:-translate-y-1 hover:shadow-[0_6px_12px_rgba(0,0,0,0.06),0_26px_56px_-18px_rgba(0,0,0,0.28)] active:translate-y-0 active:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0",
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

interface BentoTileProps
  extends
    Omit<ComponentPropsWithoutRef<"div">, "color">,
    VariantProps<typeof bentoTileVariants> {
  /**
   * Render as the child element (e.g. an `<a>` / view-transition `Link`) so a
   * whole tile is one click target while keeping the grid semantics.
   */
  asChild?: boolean;
  children?: ReactNode;
}

export function BentoTile({
  span,
  tall,
  tone,
  padding,
  interactive,
  asChild = false,
  className,
  children,
  ...props
}: BentoTileProps) {
  const Comp = asChild ? Slot : "div";
  return (
    <Comp
      data-slot="bento-tile"
      className={cn(
        bentoTileVariants({ span, tall, tone, padding, interactive }),
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}

export { bentoTileVariants };
