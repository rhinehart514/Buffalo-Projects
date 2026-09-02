import type { Metadata } from "next";

import { ParticipationModes } from "./ParticipationModes";

export const metadata: Metadata = {
  title: "Continuation model — Buffalo Projects",
  description:
    "An internal interaction study for starting work, returning to changes, and moving one Project forward.",
  robots: { index: false, follow: false },
};

export default function ParticipationModesPage() {
  return <ParticipationModes />;
}
