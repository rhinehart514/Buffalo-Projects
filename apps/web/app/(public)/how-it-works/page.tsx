import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "How It Works - Buffalo Projects",
  description:
    "How Buffalo Projects turns real work into dense project pages students can publish, send, and improve.",
};

export default function HowItWorksPage() {
  return (
    <ProductInfoPage
      eyebrow="How it works"
      title="Drop a project. Make it dense. Publish. Send."
      body="Buffalo Projects is an open-source project accelerator: what you built, what makes it believable, what is missing, where to send it, and what to improve after someone opens it."
      primaryCta={{
        href: "/join",
        label: "Drop a project",
      }}
      secondaryCta={{ href: "/example", label: "See an example" }}
      variant="system"
      blocks={[
        {
          label: "01",
          title: "Capture one real project",
          body: "Start with a repo, live URL, case study, document, workflow, or plain description. The project workflow begins from something real.",
        },
        {
          label: "02",
          title: "Structure the project",
          body: "Add logs, milestones, source links, GitHub activity, outcomes, and vouches so the story has something inspectable behind it.",
        },
        {
          label: "03",
          title: "Send and improve",
          body: "Use the strongest profile or project link for internships, grants, accelerators, collaborators, cold emails, interviews, and founder programs.",
        },
      ]}
    />
  );
}
