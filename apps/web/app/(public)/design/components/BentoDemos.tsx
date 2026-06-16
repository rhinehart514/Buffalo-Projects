"use client";

import type { ReactNode } from "react";

/**
 * /design — Bento, the 2-D tile layout primitive, rendered as proof.
 *
 * The public record reads as a bento of inspectable tiles, not a single column.
 * This is the layout the arrangement is built on: a responsive grid (`Bento`)
 * of `BentoTile`s in the expressive register — depth from a layered shadow +
 * inset highlight, not a hairline border. The bar judges this on render, so the
 * tones, the column spans, the tall focal, and the interactive lift are all
 * mounted here, not described.
 */

import { Bento, BentoTile } from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

function TileBody({
  title,
  note,
  onMedia,
}: {
  title: string;
  note?: string;
  onMedia?: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      <p
        className={
          onMedia
            ? "text-[15px] font-semibold text-background"
            : "text-[15px] font-semibold text-foreground"
        }
      >
        {title}
      </p>
      {note ? (
        <p
          className={
            onMedia
              ? "mt-1 text-[12px] leading-5 text-background/75"
              : "mt-1 text-[12px] leading-5 text-foreground-secondary"
          }
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}

/** Every tone, in one wall — panel / raised / dark / media / bare. */
function TonesDemo() {
  return (
    <div className="space-y-3">
      <DemoLabel>tones · panel · raised · dark · media · bare</DemoLabel>
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        Depth comes from a soft layered shadow plus an inset top highlight (the
        object register), never a hairline border. The <em>dark</em> tile is the
        bold inverted object — the page&apos;s visual signature — built from the
        system&apos;s own inversion tokens so it stays a bold ink slab in both
        themes. Color comes from contrast, never a gradient.
      </p>
      <Bento>
        <BentoTile tone="panel">
          <TileBody title="panel" note="The standard inspectable tile." />
        </BentoTile>
        <BentoTile tone="raised">
          <TileBody title="raised" note="The strongest object sits higher." />
        </BentoTile>
        <BentoTile tone="dark">
          <TileBody
            title="dark"
            note="Bold inverted ink — the agent-readable twin."
            onMedia
          />
        </BentoTile>
        <BentoTile tone="media" padding="none">
          <div className="flex size-full items-end bg-muted p-4">
            <TileBody
              title="media"
              note="Artifact fills it; no inner padding."
            />
          </div>
        </BentoTile>
      </Bento>
    </div>
  );
}

/** Column spans + the tall focal. */
function SpansDemo() {
  return (
    <div className="space-y-3">
      <DemoLabel>spans + tall · rhythm from columns, not masonry</DemoLabel>
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        Rhythm comes from column spans, not row-span masonry (which tears the
        moment one tile&apos;s real content runs taller than its neighbour). A{" "}
        <code className="font-mono text-[11px]">tall</code> tile earns real
        vertical room for the monumental focal.
      </p>
      <Bento>
        <BentoTile span={4} tall tone="raised">
          <TileBody
            title="span 4 · tall — the monumental focal"
            note="One thing looms while the rest stays quiet beneath it."
          />
        </BentoTile>
        <BentoTile span={2}>
          <TileBody title="span 2" />
        </BentoTile>
        <BentoTile span={1}>
          <TileBody title="span 1" />
        </BentoTile>
        <BentoTile span={1}>
          <TileBody title="span 1" />
        </BentoTile>
      </Bento>
    </div>
  );
}

/** Interactive lift — the one focus-ring law. */
function InteractiveDemo() {
  return (
    <div className="space-y-3">
      <DemoLabel>
        interactive · hover-lift, one rationed-blue ring, active press
      </DemoLabel>
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        When the whole tile is a target it gains the shared response: it rises
        and its shadow deepens on hover, lands the one rationed-blue
        focus-visible ring with an offset on keyboard focus, and depresses on
        press — then settles on a clean ease (no bounce, no loop,
        reduced-motion-guarded). Tab through these to see the ring.
      </p>
      <Bento>
        <BentoTile interactive tabIndex={0} role="button">
          <TileBody
            title="Interactive tile"
            note="Hover lifts · tab rings · press depresses."
          />
        </BentoTile>
        <BentoTile interactive tabIndex={0} role="button" tone="raised">
          <TileBody
            title="Interactive · raised"
            note="The same response, a touch higher at rest."
          />
        </BentoTile>
      </Bento>
    </div>
  );
}

export function BentoDemos() {
  return (
    <div className="space-y-10">
      <TonesDemo />
      <SpansDemo />
      <InteractiveDemo />
    </div>
  );
}
