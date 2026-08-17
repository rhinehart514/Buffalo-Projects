import type { Metadata } from "next";

import { FoundationLibrary } from "./FoundationLibrary";

export const revalidate = 300;

const DESCRIPTION =
  "The live Buffalo Projects pill-and-glass UI foundation: materials, controls, workspace anatomy, states, and source inventory.";

export const metadata: Metadata = {
  title: "UI foundation — Buffalo Projects",
  description: DESCRIPTION,
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return <FoundationLibrary />;
}
