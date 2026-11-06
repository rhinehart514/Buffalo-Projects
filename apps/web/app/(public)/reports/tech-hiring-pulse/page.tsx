import {
  TechPulseReport,
  techPulseMetadata,
} from "../_components/TechPulseReport";

import { TECH_PULSE_EDITIONS } from "@/reports/techPulseEditions";

const LATEST = TECH_PULSE_EDITIONS[0]!;

// The latest edition, canonical at its own month URL so citations stay stable.
export const metadata = techPulseMetadata(LATEST);

export default function TechHiringPulse() {
  return <TechPulseReport edition={LATEST} editions={TECH_PULSE_EDITIONS} />;
}
