import type { Metadata } from "next";

import { PodView } from "./PodView";

export const metadata: Metadata = {
  title: "Your Pod — Buffalo Projects",
};

export default function PodPage() {
  return <PodView />;
}
