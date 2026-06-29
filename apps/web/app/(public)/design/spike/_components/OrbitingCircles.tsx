import React from "react";

import { cn } from "@/lib/utils";

/**
 * OrbitingCircles — Magic UI (https://magicui.design/docs/components/orbiting-circles),
 * pulled from the shadcn registry and adapted to this repo:
 *   - children are centred on the container (top/left 50% + negative margins)
 *     so they orbit the SAME centre as the path ring, not the top-left corner;
 *   - the `animate-orbit` loop + its reduced-motion pause live in globals.css.
 * Otherwise faithful to the source — this is the real external component, not a
 * hand-rolled lookalike.
 */
export interface OrbitingCirclesProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  children?: React.ReactNode;
  reverse?: boolean;
  duration?: number;
  delay?: number;
  radius?: number;
  path?: boolean;
  iconSize?: number;
  speed?: number;
  /** Stroke for the orbit path ring (defaults to a hairline white on dark). */
  pathClassName?: string;
}

export function OrbitingCircles({
  className,
  children,
  reverse,
  duration = 20,
  radius = 160,
  path = true,
  iconSize = 30,
  speed = 1,
  pathClassName,
  ...props
}: OrbitingCirclesProps) {
  const calculatedDuration = duration / speed;
  return (
    <>
      {path && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          version="1.1"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <circle
            className={cn("stroke-white/10 stroke-1", pathClassName)}
            cx="50%"
            cy="50%"
            r={radius}
            fill="none"
          />
        </svg>
      )}
      {React.Children.map(children, (child, index) => {
        const angle = (360 / React.Children.count(children)) * index;
        return (
          <div
            style={
              {
                "--duration": calculatedDuration,
                "--radius": radius,
                "--angle": angle,
                width: `${iconSize}px`,
                height: `${iconSize}px`,
                marginLeft: `${-iconSize / 2}px`,
                marginTop: `${-iconSize / 2}px`,
              } as React.CSSProperties
            }
            className={cn(
              "animate-orbit absolute left-1/2 top-1/2 flex transform-gpu items-center justify-center rounded-full",
              { "[animation-direction:reverse]": reverse },
              className,
            )}
            {...props}
          >
            {child}
          </div>
        );
      })}
    </>
  );
}
