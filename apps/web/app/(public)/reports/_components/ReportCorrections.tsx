import Link from "next/link";

import { correctionsFor } from "@/reports/corrections";

function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}

/** Dated corrections, placed above an edition's figures. */
export function ReportCorrections({ publishedOn }: { publishedOn: string }) {
  const corrections = correctionsFor(publishedOn);
  if (corrections.length === 0) {
    return null;
  }
  return (
    <aside
      className="mt-10 max-w-[72ch] border-l-4 border-[var(--bp-signal-active)] bg-[var(--bp-field-secondary)] px-5 py-4 text-[14px] leading-6 text-[var(--bp-text)]"
      aria-label="Corrections"
    >
      {corrections.map((correction) => (
        <p key={correction.on}>
          <strong>Correction, {formatDay(correction.on)}:</strong>{" "}
          {correction.text}
        </p>
      ))}
      <p className="mt-2">
        <Link
          className="underline underline-offset-4"
          href="/methodology/jobs-and-events#corrections"
        >
          All corrections
        </Link>
      </p>
    </aside>
  );
}
