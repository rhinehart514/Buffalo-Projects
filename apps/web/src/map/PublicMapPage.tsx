import type { MapQuestion } from "./mapQuestions";
import type { PublicMapFieldProjection } from "./projections";
import { PublicMapShell } from "./PublicMapShell";

import { publicProfilesOpen } from "@/domain/publicProfiles";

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
      field={field}
      builders={publicProfilesOpen()}
      nowIso={new Date().toISOString()}
      liveClock
      browseLinks={browseLinks}
      browseLabel={browseLabel}
      questions={questions}
    />
  );
}
