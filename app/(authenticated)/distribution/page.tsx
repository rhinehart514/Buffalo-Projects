import type { Metadata } from "next";

import { DistributionToolkit } from "./DistributionToolkit";

export const metadata: Metadata = {
  title: "Distribution Toolkit — Buffalo Projects",
  description:
    "AI-powered distribution tools: target list builder, message crafter, content repurposer, distribution tracker.",
};

export default function DistributionPage() {
  return <DistributionToolkit />;
}
