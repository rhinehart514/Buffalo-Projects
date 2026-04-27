import type { Metadata } from "next";

import { EmployerSearchScreen } from "./screen";

export const metadata: Metadata = {
  title: "For employers — Buffalo Projects",
  description:
    "Hire builders by what they shipped, not what they claimed. Request early access.",
};

export default function EmployerPage() {
  return <EmployerSearchScreen />;
}
