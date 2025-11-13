import type { Metadata } from "next";

import { GalleryScreen } from "./GalleryScreen";

export const metadata: Metadata = {
  title: "Explore • Buffalo Projects",
  description:
    "See what's building in Buffalo. Browse public projects, filter by stage or location, and support local builders.",
};

export default function GalleryPage() {
  return <GalleryScreen />;
}
