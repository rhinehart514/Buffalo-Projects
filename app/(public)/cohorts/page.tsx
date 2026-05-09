import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Cohorts - Buffalo Projects",
  description:
    "Buffalo Projects cohorts help students create stronger project proof in five weeks.",
};

export default function CohortsPage() {
  return (
    <ProductInfoPage
      eyebrow="Cohorts"
      title="Five weeks to strengthen your proof."
      body="Cohorts are proof acceleration: weekly shipping, dated milestones, vouches, and a project-backed profile that gets stronger as the work happens."
      primaryCta={{ href: "/join", label: "Create profile" }}
      secondaryCta={{ href: "/how-it-works", label: "How it works" }}
      variant="program"
      blocks={[
        {
          label: "Week 1",
          title: "Pick the work that should travel.",
          body: "Each builder starts with one inspectable project and a clear claim about why it matters.",
        },
        {
          label: "Weeks 2-4",
          title: "Ship, update, and build momentum.",
          body: "Pods keep the work moving while the product captures dated updates, source links, decisions, and proof gaps.",
        },
        {
          label: "Week 5",
          title: "Leave with proof worth sending.",
          body: "Final reviews, vouches, and application materials flow back into the builder's project-backed profile.",
        },
      ]}
    />
  );
}
