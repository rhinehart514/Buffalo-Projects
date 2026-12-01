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
      className="mt-12 max-w-[68ch] text-[15px] leading-7 text-[var(--bp-text-muted)]"
    >
      <h2
        id="corrections-heading"
        className="text-[24px] font-semibold text-[var(--bp-text)]"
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
                className="font-mono text-[13px] text-[var(--bp-text)]"
              >
                {entry.on}
              </time>{" "}
              <span className="text-[var(--bp-text)]">
                {SCOPE_LABELS[entry.scope]}.
              </span>{" "}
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
