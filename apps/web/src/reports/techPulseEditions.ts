import { TechPulseEditionSchema } from "./techPulse";

import { TECH_PULSE_EDITION_FILES } from "@/data/reports/techPulseEditionFiles";

/** Frozen by apps/web/scripts/freeze-tech-pulse.ts, newest first. */
export const TECH_PULSE_EDITIONS = TECH_PULSE_EDITION_FILES.map((edition) =>
  TechPulseEditionSchema.parse(edition),
).sort((left, right) => right.edition.localeCompare(left.edition));
