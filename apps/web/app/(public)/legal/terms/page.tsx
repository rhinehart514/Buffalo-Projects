import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { PublicLegalPage } from "@/components/public/PublicLegalPage";
import { publicPageMetadata } from "@/lib/publicPages";

const DESCRIPTION = "Terms of Service for Buffalo Projects.";

export const metadata: Metadata = publicPageMetadata({
  title: "Terms of Service",
  description: DESCRIPTION,
  path: publicPage.path,
});

const SECTIONS = [
  {
    heading: "The basics",
    body: "Buffalo Projects is free to use today — no paid tiers, no hidden fees. You own your content. We host and display it.",
  },
  {
    heading: "What you can do",
    body: "Create a project-backed profile, log your work, collect vouches, and share your link. Build in public or keep it private. Use the platform for any legitimate builder, operator, or student work.",
  },
  {
    heading: "What you can't do",
    body: "Impersonate someone else. Post vouch content you didn't write. Scrape the platform. Use it to spam or harass.",
  },
  {
    heading: "Your content",
    body: "You own everything you post. By using Buffalo Projects you grant us a license to display it on your public profile and project pages. We don't claim ownership.",
  },
  {
    heading: "Account termination",
    body: "We can suspend accounts that violate these terms. You can request account deletion at any time. If a shared Project still uses the account as its storage home, deletion pauses rather than erasing another owner's work.",
  },
  {
    heading: "Liability",
    body: "Buffalo Projects is provided as-is. We're not liable for opportunities you miss, vouches you don't receive, or outages. Use your judgment.",
  },
  {
    heading: "Changes",
    body: "We'll update this page and note the date above. If anything material changes, we'll email you.",
  },
  {
    heading: "Contact",
    body: "hi@buffaloprojects.com",
  },
] as const;

export default function TermsPage() {
  return (
    <PublicLegalPage
      title="Terms of Service"
      path="/legal/terms"
      description={DESCRIPTION}
      updatedAt="2026-08-30"
      updatedLabel="August 30, 2026"
      sections={SECTIONS}
    />
  );
}
