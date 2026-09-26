import type { PublicMapFieldProjection } from "./projections";
import { PublicMapShell } from "./PublicMapShell";

export interface PublicMapPageProps {
  readonly field: PublicMapFieldProjection;
}

export function PublicMapPage({ field }: PublicMapPageProps) {
  const nowIso = new Date().toISOString();
  return (
    <PublicMapShell
      field={field}
      nowIso={nowIso}
      jobsEvidence={field.data.jobsEvidence}
      liveClock
    />
  );
}
