import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "How It Works - Buffalo Projects",
  description:
    "How Buffalo Projects helps students turn real work into project-backed profiles.",
};

export default function HowItWorksPage() {
  return (
    <ProductInfoPage
      eyebrow="How it works"
      title="Create profile. Add projects. Prove the work."
      body="Buffalo Projects turns scattered work into a project-backed profile: what you built, what proves it, what changed recently, and the next step you want."
      primaryCta={{
        href: "/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew",
        label: "Create profile",
      }}
      secondaryCta={{ href: "/example", label: "See an example" }}
      variant="system"
      blocks={[
        {
          label: "01",
          title: "Add one project",
          body: "Start with a repo, live URL, case study, document, workflow, or plain description. The profile begins from something real.",
        },
        {
          label: "02",
          title: "Attach proof",
          body: "Add logs, milestones, source links, GitHub activity, and vouches so the story has something inspectable behind it.",
        },
        {
          label: "03",
          title: "Share the profile",
          body: "Use the profile for internships, grants, accelerators, collaborators, cold emails, interviews, and founder programs.",
        },
      ]}
    />
  );
}
