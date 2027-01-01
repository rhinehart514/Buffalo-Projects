import { DetailSection } from "@/components/patterns/Detail";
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
    <DetailSection id="corrections" title="Corrections">
      <p>
        When we find that something we published was wrong, we fix it and record
        the fix here with the date it went out. A correction to a monthly report
        also appears at the top of that report.
      </p>
      {entries.length > 0 ? (
        <ul className="max-w-(--page-measure) space-y-3">
          {entries.map((entry) => (
            <li key={`${entry.on}:${entry.scope}:${entry.text}`}>
              <time dateTime={entry.on} className="text-ink">
                {entry.on}
              </time>{" "}
              <span className="text-ink">{SCOPE_LABELS[entry.scope]}.</span>{" "}
              {entry.text}
            </li>
          ))}
        </ul>
      ) : (
        <p>No corrections yet.</p>
      )}
    </DetailSection>
  );
}
