import type { Metadata } from "next";

import { RedesignShowcase } from "@/components/design-system/RedesignShowcase";

export const metadata: Metadata = {
  title: "Design System",
  description:
    "Buffalo Projects interface system showcase for foundations, components, states, and representative product surfaces.",
};

export default function DesignSystemPage() {
  return <RedesignShowcase />;
}
