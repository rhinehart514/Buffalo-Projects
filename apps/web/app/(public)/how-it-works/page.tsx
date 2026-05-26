import type { Metadata } from "next";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "How it works — Buffalo Projects",
  description:
    "How Buffalo Projects turns real shipped work into something people and agents can find.",
};

export default function HowItWorksPage() {
  return (
    <ProductInfoPage
      eyebrow="How it works"
      title="Start with what you built. Make it findable."
      body="Buffalo Projects turns shipped work into structured proof — readable by people, by agents, and by whoever comes looking next. Built for college builders shipping in Buffalo."
      primaryCta={{
        href: "/join",
        label: "Show your work",
      }}
      secondaryCta={{ href: "/example", label: "See an example" }}
      variant="system"
      blocks={[
        {
          label: "01",
          title: "Start with something real",
          body: "A repo, a live URL, a case study, a campaign brief, a research doc, a community project. GitHub and LinkedIn are optional inputs, never required.",
        },
        {
          label: "02",
          title: "Add what a bullet can't carry",
          body: "Vouches from people who saw it happen. Outcomes with real numbers. Milestones, evidence, and structure agents can read.",
        },
        {
          label: "03",
          title: "Get found",
          body: "Send the link, or let recruiters, accelerators, mentors, grant committees, and their agents find you via search, MCP, or API.",
        },
      ]}
    />
  );
}
