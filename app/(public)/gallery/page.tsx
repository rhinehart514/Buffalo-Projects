import type { Metadata } from "next";

import { GalleryScreen } from "./GalleryScreen";

export const metadata: Metadata = {
  title: "Gallery • Buffalo Projects",
  description:
    "Browse every public Buffalo project, filter by stage or tag, and leave thoughtful feedback.",
};

export default function GalleryPage() {
  return <GalleryScreen />;
}
