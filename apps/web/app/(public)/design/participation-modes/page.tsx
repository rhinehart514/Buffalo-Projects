import type { Metadata } from "next";

import { ParticipationModes } from "./ParticipationModes";

export const metadata: Metadata = {
  title: "Participation model — Buffalo Projects",
  description:
    "An internal interface study for entering and using one Buffalo Projects local-intelligence product.",
  robots: { index: false, follow: false },
};

export default function ParticipationModesPage() {
  return <ParticipationModes />;
}
