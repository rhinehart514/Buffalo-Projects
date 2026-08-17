import type { Metadata } from "next";

import { FoundationLibrary } from "./FoundationLibrary";

export const revalidate = 300;

const DESCRIPTION =
  "The live Buffalo Projects UI foundation workbench: tokens, accessible controls, composition, responsive states, and source references.";

export const metadata: Metadata = {
  title: "UI foundation — Buffalo Projects",
  description: DESCRIPTION,
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return <FoundationLibrary />;
}
