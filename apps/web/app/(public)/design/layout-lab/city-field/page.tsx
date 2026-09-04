import type { Metadata } from "next";

import { CityField, type StudyMode } from "./CityField";

export const metadata: Metadata = {
  title: "City Field interface study — Buffalo Projects",
  description:
    "An internal layout study for coordinate, Job, Event, and active Project views in Buffalo Projects.",
  robots: { index: false, follow: false },
};

const MODES = new Set<StudyMode>(["explore", "job", "event", "project"]);

export default async function CityFieldPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const initialMode = MODES.has(view as StudyMode)
    ? (view as StudyMode)
    : undefined;

  return <CityField initialMode={initialMode} />;
}
