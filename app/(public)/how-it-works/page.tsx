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
      primaryCta={{ href: "/signup", label: "Create page" }}
      secondaryCta={{ href: "/example", label: "View example" }}
      blocks={[
        {
          label: "01",
          title: "Create proof",
          body: "Add a project, one-line description, role, stage, links, and the first artifact a reviewer can inspect.",
        },
        {
          label: "02",
          title: "Strengthen proof",
          body: "Attach evidence, milestones, GitHub activity, vouches, and skill mappings until the project is credible.",
        },
        {
          label: "03",
          title: "Use proof",
          body: "Turn the proof page into application copy, interview notes, share links, and opportunity readiness signals.",
        },
      ]}
    />
  );
}
