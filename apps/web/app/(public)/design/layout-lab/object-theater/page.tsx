import type { Metadata } from "next";

import { ObjectTheater, type TheaterStage } from "./ObjectTheater";

export const metadata: Metadata = {
  title: { absolute: "Object Theater — Buffalo Projects layout study" },
  description:
    "An internal interaction study for source-backed Organization, Space, Profile, and authority handoff surfaces.",
  robots: { index: false, follow: false },
};

const STAGES = new Set<TheaterStage>([
  "organization",
  "space",
  "profile",
  "handoff",
]);

export default async function ObjectTheaterPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const initialStage = STAGES.has(view as TheaterStage)
    ? (view as TheaterStage)
    : undefined;

  return <ObjectTheater initialStage={initialStage} />;
}
