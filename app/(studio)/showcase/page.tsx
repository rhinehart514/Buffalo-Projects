import { ShowcaseGalleryScreen } from "./ShowcaseGalleryScreen";

export const metadata = {
  title: "Showcase Gallery | Buffalo Projects",
  description:
    "Explore innovative projects from the Buffalo entrepreneurship community",
};

// This page requires authentication and uses client-side state
export const dynamic = "force-dynamic";

export default function ShowcasePage() {
  return <ShowcaseGalleryScreen />;
}
