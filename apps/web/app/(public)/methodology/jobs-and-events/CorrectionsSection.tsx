import type { CorrectionLogEntry } from "@/reports/corrections";

const SCOPE_LABELS: Record<CorrectionLogEntry["scope"], string> = {
  report: "Monthly report",
  data: "Jobs data",
};

/** Every correction to published reports and data, newest first. */
export function CorrectionsSection({
  entries,
}: {
  entries: readonly CorrectionLogEntry[];
}) {
  return (
    <section
      id="corrections"
      aria-labelledby="corrections-heading"
      className="mt-16 text-ink-2"
    >
      <h2
        id="corrections-heading"
        className="font-display text-title leading-snug tracking-display text-ink"
      >
        Corrections
      </h2>
      <p className="mt-4">
        When we find that something we published was wrong, we fix it and record
        the fix here with the date it went out. A correction to a monthly report
        also appears at the top of that report.
      </p>
      {entries.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {entries.map((entry) => (
            <li key={`${entry.on}:${entry.scope}:${entry.text}`}>
              <time
                dateTime={entry.on}
                className="font-sans text-control text-ink"
              >
                {entry.on}
              </time>{" "}
              <span className="text-ink">{SCOPE_LABELS[entry.scope]}.</span>{" "}
              {entry.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4">No corrections yet.</p>
      )}
    </section>
  );
}
