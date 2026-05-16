import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Cohorts - Buffalo Projects",
  description:
    "Buffalo Projects cohorts compress five weeks of shipping into stronger public projects.",
};

export default function CohortsPage() {
  return (
    <ProductInfoPage
      eyebrow="Cohorts"
      title="Five weeks to turn motion into projects worth sending."
      body="Cohorts are project acceleration inside the open-source Buffalo standard: weekly shipping, dated milestones, vouches, and a sendable profile that gets stronger as the work happens."
      primaryCta={{ href: "/join", label: "Drop a project" }}
      secondaryCta={{ href: "/how-it-works", label: "How it works" }}
      variant="program"
      blocks={[
        {
          label: "Week 1",
          title: "Pick the work that should travel.",
          body: "Each builder starts with one inspectable project and a clear claim about where the project should go.",
        },
        {
          label: "Weeks 2-4",
          title: "Ship, update, and make it dense.",
          body: "Pods keep the work moving while Buffalo captures dated updates, source links, decisions, and density gaps.",
        },
        {
          label: "Week 5",
          title: "Leave with projects worth sending.",
          body: "Final reviews, vouches, share assets, and application materials flow back into the builder's project workflow.",
        },
      ]}
    />
  );
}
