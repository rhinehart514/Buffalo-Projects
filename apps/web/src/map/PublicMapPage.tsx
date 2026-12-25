import type { MapQuestion } from "./mapQuestions";
import { PublicMapShell } from "./PublicMapShell";

import type { PublicMapFieldProjection } from "@/search/projections";

export interface PublicMapPageProps {
  readonly field: PublicMapFieldProjection;
  readonly browseLinks?: readonly { href: string; label: string }[];
  readonly browseLabel?: string;
  readonly questions?: readonly MapQuestion[];
}

export function PublicMapPage({
  field,
  browseLinks,
  browseLabel,
  questions,
}: PublicMapPageProps) {
  return (
    <PublicMapShell
      // The shell never reads evidence; it stays in the API and MCP
      // projections. Sending it cost every map page about 16 KB.
      field={{ ...field, evidence: [] }}
      nowIso={new Date().toISOString()}
      liveClock
      browseLinks={browseLinks}
      browseLabel={browseLabel}
      questions={questions}
    />
  );
}
