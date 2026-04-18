import type { Metadata } from "next";

import { UniversityScreen } from "./screen";

export const metadata: Metadata = {
  title: "Campus dashboard — Buffalo Projects",
  description: "Track student outcomes, AI readiness, and placement.",
};

export default function UniversityPage() {
  return <UniversityScreen />;
}
