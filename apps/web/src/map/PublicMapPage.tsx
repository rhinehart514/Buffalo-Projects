import { getPublicMapFieldProjection } from "./data";
import { PublicMapShell } from "./PublicMapShell";

export function PublicMapPage() {
  return (
    <PublicMapShell
      field={getPublicMapFieldProjection()}
      nowIso={new Date().toISOString()}
      liveClock
    />
  );
}
