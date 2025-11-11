import type { Metadata } from "next";

import { ShowcaseNewScreen } from "./ShowcaseNewScreen";

export const metadata: Metadata = {
  title: "Create Showcase Project | Buffalo Projects",
  description: "Create a new showcase project profile",
};

// This page requires authentication and uses client-side state
export const dynamic = "force-dynamic";

export default function ShowcaseNewPage() {
  return <ShowcaseNewScreen />;
}
