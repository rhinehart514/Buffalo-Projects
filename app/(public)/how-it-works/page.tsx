import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "How It Works - Buffalo Projects",
  description:
    "How Buffalo Projects helps student builders turn real work into public visibility.",
};

export default function HowItWorksPage() {
  return (
    <ProductInfoPage
      eyebrow="How it works"
      title="Build, publish, get seen."
      body="Buffalo Projects turns scattered work into a proof page built for visibility: what you built, what changed recently, proof behind the work, and the next step you want."
      primaryCta={{
        href: "/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew",
        label: "Create page",
      }}
      secondaryCta={{ href: "/example", label: "See an example" }}
      variant="system"
      blocks={[
        {
          label: "01",
          title: "Show the work",
          body: "Start with a repo, live URL, case study, document, or plain description. The page begins from something real.",
        },
        {
          label: "02",
          title: "Attach proof",
          body: "Add logs, milestones, source links, GitHub activity, and vouches so the story has something inspectable behind it.",
        },
        {
          label: "03",
          title: "Send the page",
          body: "Use the proof page for internships, grants, accelerators, collaborators, cold emails, interviews, and founder programs.",
        },
      ]}
    />
  );
}
