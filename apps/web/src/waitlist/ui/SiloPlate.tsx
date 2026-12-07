"use client";

import { HalftoneDots } from "@paper-design/shaders-react";
import { useEffect, useState } from "react";

import plate from "./SiloPlate.module.css";

import { FOUNDATIONS } from "@/tokens/foundations";

const DESK_WIDTH = 1440;
const DOT_AT_DESK = 0.16;
const DOT_FINEST = 0.09;

/** HAER NY-239-1: the grain elevators on the Buffalo River, 1990. Public domain. */
export const SILO_PHOTO = {
  src: "/images/beta/haer-ny-239-1.jpg",
  credit: "Buffalo grain elevators, 1990 · HAER NY-239-1",
  source: "Library of Congress · public domain",
  href: "https://www.loc.gov/pictures/item/ny1667.photos.350072p",
} as const;

/**
 * The picture under /beta: the elevators printed as a halftone that fades
 * up into the canvas. The shader draws in the browser only, so the server
 * and the first paint show the canvas and nothing moves.
 */
export function SiloPlate() {
  const [image, setImage] = useState<string | null>(null);
  const [dot, setDot] = useState(DOT_AT_DESK);

  useEffect(() => {
    // The shader takes an absolute address.
    setImage(new URL(SILO_PHOTO.src, window.location.origin).href);
    // Dots are sized to the picture, so a wide screen would print them huge:
    // past a desk's width they shrink to keep the same grain.
    setDot(
      Math.max(
        DOT_FINEST,
        DOT_AT_DESK * Math.min(1, DESK_WIDTH / window.innerWidth),
      ),
    );
  }, []);

  return (
    <div className={plate["plate"]} aria-hidden="true">
      {image ? (
        <HalftoneDots
          className={plate["dots"]}
          image={image}
          fit="cover"
          colorFront={FOUNDATIONS.ink}
          colorBack={FOUNDATIONS.canvas}
          type="classic"
          grid="hex"
          size={dot}
          radius={1.1}
          contrast={0.55}
          grainMixer={0.15}
          grainOverlay={0.08}
        />
      ) : null}
    </div>
  );
}
