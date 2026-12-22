import type { Metadata } from "next";

import { SavedScreen } from "@/saved/SavedScreen";

export const metadata: Metadata = {
  title: "Saved",
  robots: { index: false, follow: false },
};

/** Saved: open to anyone; signed out it lists what this device kept. */
export default function SavedRoute() {
  return <SavedScreen />;
}
