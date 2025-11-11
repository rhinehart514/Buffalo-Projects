import type { Metadata } from "next";

import { ShowcaseNewScreen } from "./ShowcaseNewScreen";

export const metadata: Metadata = {
  title: "Create Showcase Project | Buffalo Projects",
  description: "Create a new showcase project profile",
};

export default function ShowcaseNewPage() {
  return <ShowcaseNewScreen />;
}
