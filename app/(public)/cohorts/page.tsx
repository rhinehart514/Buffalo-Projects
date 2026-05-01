import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Cohorts - Buffalo Projects",
  description:
    "Buffalo Projects cohorts are proof acceleration sprints for student builders.",
};

export default function CohortsPage() {
  return (
    <ProductInfoPage
      eyebrow="Proof acceleration"
      title="Cohorts turn building into a visible record of motion."
      body="The cohort layer is not a separate community feed. It is a structured sprint that helps builders ship, document, defend, and share stronger proof."
      primaryCta={{ href: "/join", label: "Join a cohort" }}
      secondaryCta={{ href: "/how-it-works", label: "How proof works" }}
      blocks={[
        {
          label: "Week flow",
          title: "Milestones over meetings",
          body: "Each week produces a concrete project update, evidence link, learning note, and next action.",
        },
        {
          label: "Pods",
          title: "Accountability without noise",
          body: "Small groups help builders keep momentum while the product turns progress into public proof.",
        },
        {
          label: "Demo",
          title: "Demo day becomes proof",
          body: "Final demos, vouches, and application materials flow back into each builder's proof page.",
        },
      ]}
    />
  );
}
