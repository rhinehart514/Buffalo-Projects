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
      variant="program"
      blocks={[
        {
          label: "Week 1",
          title: "Pick the artifact that will carry the page.",
          body: "Each builder starts with one inspectable piece of work and a clear claim about what it proves.",
        },
        {
          label: "Weeks 2-4",
          title: "Ship, log, and tighten the evidence trail.",
          body: "Pods keep momentum high while the product captures dated updates, source links, decisions, and proof gaps.",
        },
        {
          label: "Week 5",
          title: "Turn demo day into a page worth sending.",
          body: "Final reviews, vouches, and application materials flow back into the builder's proof page.",
        },
      ]}
    />
  );
}
