import type { MapQuestion } from "./mapQuestions";
import type { PublicMapFieldProjection } from "./projections";
import { PublicMapShell } from "./PublicMapShell";

export interface PublicMapPageProps {
  readonly field: PublicMapFieldProjection;
  /** Builder pages are public (PUBLIC_PROFILES_OPEN), so Builders is a place. */
  readonly builders: boolean;
  readonly browseLinks?: readonly { href: string; label: string }[];
  readonly browseLabel?: string;
  readonly questions?: readonly MapQuestion[];
}

export function PublicMapPage({
  field,
  builders,
  browseLinks,
  browseLabel,
  questions,
}: PublicMapPageProps) {
  return (
    <PublicMapShell
      // The shell never reads evidence; it stays in the API and MCP
      // projections. Sending it cost every map page about 16 KB.
      field={{ ...field, evidence: [] }}
      builders={builders}
      nowIso={new Date().toISOString()}
      liveClock
      browseLinks={browseLinks}
      browseLabel={browseLabel}
      questions={questions}
    />
  );
}
