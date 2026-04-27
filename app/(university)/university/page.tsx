import type { Metadata } from "next";

import { UniversityScreen } from "./screen";

export const metadata: Metadata = {
  title: "For universities — Buffalo Projects",
  description:
    "Give every student in your program a project page that builds itself. Request early access.",
};

export default function UniversityPage() {
  return <UniversityScreen />;
}
