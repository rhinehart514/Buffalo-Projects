"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useMemo,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";

import styles from "./diagrams.module.css";
import { thousands, type JobUnits, type WageLadder } from "./diagramSeries";
import { citationKitPath } from "./kit";

import { cn } from "@/lib/utils";

/** Where an element falls in the order a diagram draws itself. */
const order = (index: number, extra?: CSSProperties) =>
  ({ "--i": index, ...extra }) as CSSProperties;

/** The numbered line under a diagram: what it is and where it came from. */
export function FigureCaption({
  number,
  children,
  className,
}: {
  number: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figcaption
      className={cn(
        "text-[13px] leading-5 text-[var(--bp-text-muted)]",
        className,
      )}
    >
      <span className="mr-2 font-medium text-[var(--bp-text)]">
        Fig. {number}
      </span>
      {children}
    </figcaption>
  );
}

/** One figure on a plane: what it is above, the number below. */
export function FigureTile({
  label,
  value,
  note,
  position = 0,
}: {
  label: string;
  value: string;
  note?: string;
  /** Its place among the page's planes, for the order they arrive in. */
  position?: number;
}) {
  return (
    <div
      className={cn(
        "flex min-h-37 flex-1 flex-col justify-between p-5",
        styles["tile"],
        styles["enter"],
      )}
      style={order(position)}
    >
      <p className="text-[13px] leading-5 text-[var(--bp-text-muted)]">
        {label}
      </p>
      <div>
        <p className="text-[36px] leading-none tracking-[-0.035em] tabular-nums text-[var(--bp-text)]">
          {value}
        </p>
        {note ? (
          <p className="mt-2 text-[13px] leading-5 text-[var(--bp-text-muted)]">
            {note}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const square = cn("size-2.5", styles["rounded"]);

/** One square per block of jobs, drawn on the night plate. */
export function JobUnitsDiagram({ units }: { units: JobUnits }) {
  return (
    <div aria-hidden className="flex flex-wrap gap-1.5">
      {Array.from({ length: units.steady }, (_, index) => (
        <span
          key={index}
          className={cn(square, styles["unit"], styles["onPlateInk"])}
          style={order(index)}
        />
      ))}
      {Array.from({ length: units.change }, (_, index) => (
        <span
          key={`change-${index}`}
          className={cn(
            square,
            styles["unit"],
            units.direction === "grow"
              ? styles["onPlateBlue"]
              : styles["onPlateFaint"],
          )}
          // The change arrives after the jobs it is added to.
          style={order(units.steady + index, {
            "--after": "320ms",
          } as CSSProperties)}
        />
      ))}
    </div>
  );
}

/** One square per open posting; the darker ones state their pay. */
export function PostingUnitsDiagram({
  openings,
  withPay,
}: {
  openings: number;
  withPay: number;
}) {
  return (
    <div aria-hidden className="flex flex-wrap gap-1.5">
      {Array.from({ length: openings }, (_, index) => (
        <span
          key={index}
          className={cn(
            square,
            styles["unit"],
            index < withPay ? styles["inkStrong"] : styles["inkFaint"],
          )}
          style={order(index)}
        />
      ))}
    </div>
  );
}

/**
 * Entry to experienced wage as one stroke per occupation, lowest median
 * first, with the occupation in question in blue. Pointing at a stroke names
 * it; choosing one opens that occupation.
 */
export function WageLadderDiagram({
  ladder,
  socCode,
}: {
  ladder: WageLadder;
  socCode: string;
}) {
  const [pointed, setPointed] = useState<string | null>(null);
  const span = ladder.high - ladder.low;
  const middle = ladder.low + span / 2;
  const named =
    ladder.strokes.find((stroke) => stroke.socCode === (pointed ?? socCode)) ??
    null;
  return (
    <div aria-hidden>
      <p className="mb-4 flex min-h-5 flex-wrap gap-x-3 text-[13px] leading-5">
        <span
          className={
            named?.socCode === socCode
              ? styles["blueText"]
              : "text-[var(--bp-text)]"
          }
        >
          {named?.title}
        </span>
        {named ? (
          <span className="tabular-nums text-[var(--bp-text-muted)]">
            {thousands(named.entry)} to {thousands(named.experienced)}
          </span>
        ) : null}
      </p>
      <div className="flex h-60 gap-4">
        <div className="flex w-12 shrink-0 flex-col justify-between text-[13px] leading-none text-[var(--bp-text-muted)]">
          <span>{thousands(ladder.high)}</span>
          <span>{thousands(middle)}</span>
          <span>{thousands(ladder.low)}</span>
        </div>
        <div
          className="flex min-w-0 flex-1 items-stretch"
          onPointerLeave={() => setPointed(null)}
        >
          {ladder.strokes.map((stroke, index) => (
            <Link
              key={stroke.socCode}
              href={citationKitPath(stroke.socCode)}
              // A pointer shortcut; the occupation list is the keyboard path.
              tabIndex={-1}
              className="relative min-w-0 max-w-3.75 flex-1"
              onPointerEnter={() => setPointed(stroke.socCode)}
              onPointerDown={() => setPointed(stroke.socCode)}
            >
              <span
                className={cn(
                  "absolute inset-x-[1.5px]",
                  styles["rounded"],
                  styles["stroke"],
                  styles["grow"],
                  stroke.socCode === socCode
                    ? styles["blue"]
                    : stroke.socCode === pointed
                      ? styles["inkActive"]
                      : styles["ink"],
                )}
                style={order(index, {
                  bottom: `${((stroke.entry - ladder.low) / span) * 100}%`,
                  height: `${Math.max(1.5, ((stroke.experienced - stroke.entry) / span) * 100)}%`,
                })}
              />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface FieldOccupation {
  readonly socCode: string;
  readonly title: string;
  readonly medianWage: number | null;
  readonly employment: number | null;
}

/**
 * Every occupation as one stroke, lowest median wage first; taller strokes
 * are held by more people. Occupations in `lit` are drawn in blue. Pointing
 * along the field names the occupation under the pointer, and `marked` shows
 * where one named elsewhere on the page sits.
 */
export function WageFieldDiagram({
  occupations,
  lit,
  marked = null,
}: {
  occupations: readonly FieldOccupation[];
  lit: ReadonlySet<string> | null;
  marked?: string | null;
}) {
  const router = useRouter();
  const [pointed, setPointed] = useState<string | null>(null);
  // Every occupation, re-placed only when the list changes, not on each
  // pointer move across the field.
  const { placed, most } = useMemo(() => {
    const sorted = occupations
      .flatMap((occupation) =>
        occupation.medianWage !== null && occupation.employment !== null
          ? [
              {
                ...occupation,
                wage: occupation.medianWage,
                jobs: occupation.employment,
              },
            ]
          : [],
      )
      .sort((left, right) => left.wage - right.wage);
    let largest = 1;
    for (const entry of sorted) {
      largest = Math.max(largest, entry.jobs);
    }
    return { placed: sorted, most: Math.sqrt(largest) };
  }, [occupations]);
  const active = pointed ?? marked;
  const named = placed.find((entry) => entry.socCode === active) ?? null;
  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(
      ((event.clientX - box.left) / box.width) * placed.length,
    );
    return placed[Math.min(placed.length - 1, Math.max(0, index))] ?? null;
  };
  return (
    <div aria-hidden>
      <div
        className={cn("flex h-42 items-end", styles["pointable"])}
        onPointerMove={(event) => setPointed(under(event)?.socCode ?? null)}
        onPointerLeave={() => setPointed(null)}
        // A pointer shortcut; the occupation list is the keyboard path.
        onPointerUp={(event) => {
          const chosen = event.button === 0 ? under(event) : null;
          if (chosen) {
            router.push(citationKitPath(chosen.socCode));
          }
        }}
      >
        {placed.map((entry, index) => (
          <span
            key={entry.socCode}
            className={cn(
              "min-w-0 flex-1",
              styles["stroke"],
              styles["grow"],
              styles["growUp"],
              entry.socCode === active
                ? styles["inkActive"]
                : lit === null
                  ? styles["ink"]
                  : lit.has(entry.socCode)
                    ? styles["blue"]
                    : styles["inkFaint"],
            )}
            style={order(index, {
              "--step": "1ms",
              // The one being named stands at full height so it can be found.
              height:
                entry.socCode === active
                  ? "100%"
                  : `${Math.max(2, (Math.sqrt(entry.jobs) / most) * 100)}%`,
            } as CSSProperties)}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between gap-4 text-[13px] leading-5 text-[var(--bp-text-muted)]">
        <span className="shrink-0">
          {placed[0] ? thousands(placed[0].wage) : ""} a year
        </span>
        <span className="min-w-0 truncate text-center tabular-nums text-[var(--bp-text)]">
          {named
            ? `${named.title} · ${thousands(named.wage)} · ${named.jobs.toLocaleString("en-US")} jobs`
            : ""}
        </span>
        <span className="shrink-0">
          {placed.at(-1) ? thousands(placed.at(-1)!.wage) : ""}
        </span>
      </div>
    </div>
  );
}
