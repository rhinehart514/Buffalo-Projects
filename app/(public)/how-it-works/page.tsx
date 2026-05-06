import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "How Proof Works - Buffalo Projects",
  description:
    "How Buffalo Projects turns student work into credible public proof pages.",
};

export default function HowItWorksPage() {
  return (
    <ProductInfoPage
      eyebrow="Proof system"
      title="Start with one project. Leave with a proof page."
      body="Buffalo Projects organizes scattered work into a public record: project context, evidence, milestones, skills, readiness, and materials the builder can actually send."
      primaryCta={{ href: "/join", label: "Start with an artifact" }}
      secondaryCta={{ href: "/example", label: "Inspect an example" }}
      variant="system"
      blocks={[
        {
          label: "01",
          title: "Name the work",
          body: "Start with a repo, live URL, case study, document, or plain description. The page begins from a thing someone can inspect.",
        },
        {
          label: "02",
          title: "Attach signals",
          body: "Add logs, milestones, source links, GitHub activity, and skills so the work has a dated trail instead of a static bio.",
        },
        {
          label: "03",
          title: "Send the page",
          body: "Use the proof page for applications, collaborator outreach, cohort review, and opportunity matching without explaining from scratch.",
        },
      ]}
    />
  );
}
