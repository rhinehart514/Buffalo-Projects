"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { FigureCaption, WageFieldDiagram } from "./Diagrams";
import { citationKitPath } from "./kit";

import { Input } from "@/components/ui/Input";

interface PickerOccupation {
  readonly socCode: string;
  readonly title: string;
  readonly openings: number;
  readonly medianWage: number | null;
  readonly employment: number | null;
}

/** Finds one occupation by title or SOC code among every kit. */
export function OccupationPicker({
  occupations,
}: {
  occupations: readonly PickerOccupation[];
}) {
  const [query, setQuery] = useState("");
  const [marked, setMarked] = useState<string | null>(null);
  const searching = query.trim() !== "";
  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/u).filter(Boolean);
    return occupations.filter((occupation) => {
      const text = `${occupation.title} ${occupation.socCode}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [occupations, query]);
  const lit = useMemo(
    () => (searching ? new Set(matches.map((match) => match.socCode)) : null),
    [matches, searching],
  );
  return (
    <div>
      <figure>
        <WageFieldDiagram occupations={occupations} lit={lit} marked={marked} />
        <FigureCaption number={1} className="mt-3">
          Every occupation the state reports for Western New York, lowest median
          wage first. Taller means more jobs.
          {searching ? " Your search is in blue." : ""}
        </FigureCaption>
      </figure>
      <div className="mt-10 max-w-[36rem]">
        <Input
          type="search"
          aria-label="Find an occupation"
          placeholder="Registered nurses, welders, 15-1252"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <p role="status" className="mt-3 text-[13px] text-[var(--bp-text-muted)]">
        {matches.length.toLocaleString("en-US")}{" "}
        {matches.length === 1 ? "occupation" : "occupations"}
      </p>
      <ul className="mt-4 columns-1 gap-x-8 sm:columns-2 xl:columns-3">
        {matches.map((occupation) => (
          <li key={occupation.socCode} className="break-inside-avoid">
            <Link
              className="inline-flex min-h-[32px] items-center text-[14px] leading-6 text-[var(--bp-text)] underline-offset-4 hover:underline"
              href={citationKitPath(occupation.socCode)}
              onPointerEnter={() => setMarked(occupation.socCode)}
              onPointerLeave={() => setMarked(null)}
              onFocus={() => setMarked(occupation.socCode)}
              onBlur={() => setMarked(null)}
            >
              {occupation.title}
            </Link>
            {occupation.openings > 0 ? (
              <span className="ml-2 text-[12px] text-[var(--bp-text-muted)]">
                {occupation.openings.toLocaleString("en-US")} open
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
