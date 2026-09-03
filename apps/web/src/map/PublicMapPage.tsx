import { getPublicMapFieldProjectionWithPublishedSpaces } from "./data";
import { PublicMapShell } from "./PublicMapShell";

export async function PublicMapPage() {
  return (
    <PublicMapShell
      field={await getPublicMapFieldProjectionWithPublishedSpaces()}
      nowIso={new Date().toISOString()}
      liveClock
    />
  );
}
