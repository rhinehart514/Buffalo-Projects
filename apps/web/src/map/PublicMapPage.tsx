import type { PublicMapFieldProjection } from "./projections";
import { PublicMapShell } from "./PublicMapShell";

export interface PublicMapPageProps {
  readonly field: PublicMapFieldProjection;
  readonly browseLinks?: readonly { href: string; label: string }[];
  readonly browseLabel?: string;
}

export function PublicMapPage({
  field,
  browseLinks,
  browseLabel,
}: PublicMapPageProps) {
  return (
    <PublicMapShell
      field={field}
      nowIso={new Date().toISOString()}
      liveClock
      browseLinks={browseLinks}
      browseLabel={browseLabel}
    />
  );
}
