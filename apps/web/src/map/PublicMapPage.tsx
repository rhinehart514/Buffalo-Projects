import type { PublicMapFieldProjection } from "./projections";
import { PublicMapShell } from "./PublicMapShell";

export interface PublicMapPageProps {
  readonly field: PublicMapFieldProjection;
}

export function PublicMapPage({ field }: PublicMapPageProps) {
  return (
    <PublicMapShell field={field} nowIso={new Date().toISOString()} liveClock />
  );
}
