import type { Metadata } from "next";

import { BuildWorkspace } from "@/building/ui/BuildWorkspace";

export const metadata: Metadata = {
  title: "Your build | Buffalo Projects",
  robots: { index: false, follow: false },
};
export default function BuildPage() {
  return <BuildWorkspace />;
}
