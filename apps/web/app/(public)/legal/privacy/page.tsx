import type { Metadata } from "next";

import { PublicLegalPage } from "@/components/public/PublicLegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

const SECTIONS = [
  {
    heading: "What we collect",
    body: "When you register interest in the planned working room at /open-cohort, we collect your email address, optional planning answers, and the consent you give us to contact you. Existing account holders may also have a name, GitHub username, and content they previously created. We do not sell your data.",
  },
  {
    heading: "How we use it",
    body: "We use cohort form answers only to plan sessions and send session updates. Map search text may be processed to interpret what you want to find or make. To learn what people look for and cannot find, we keep a typed reading of each Map search (its categories plus any of your words that already appear on the site; never the full text you typed, your IP address, or a cookie) for 30 days; a Global Privacy Control or Do Not Track signal turns this off. If you save a search or turn on alerts, we store the search and your alert choices with your account and email you new matches; every alert email has a one-click unsubscribe link. Existing account data continues to support the account features its owner chose to use.",
  },
  {
    heading: "What is public",
    body: "Cohort submissions are not public. For existing accounts, profile and project visibility continues to follow the setting previously selected by the account owner.",
  },
  {
    heading: "Third parties",
    body: "TypeSafe processes ordinary-language Map searches. OpenAI processes requests to the Project Field API. Google Gemini processes files a person explicitly uploads for extraction. GitHub supports an owner-authorized, one-time profile and repository metadata import. The configured SMTP provider delivers email, Vercel hosts the site, and Firebase provides authentication and data storage. We do not send these providers data for advertising.",
  },
  {
    heading: "Unsubscribing and deletion",
    body: "Every cohort email includes a removal link. Removing cohort interest deletes the email address, optional answers, and consent fields from the interest record while retaining an opaque suppression record. Existing account holders can request account deletion from Settings > Danger Zone. If a shared Project still uses the account as its storage home, deletion pauses rather than erasing another owner's work.",
  },
  {
    heading: "Contact",
    body: "Questions: hi@buffaloprojects.com",
  },
] as const;

export default function PrivacyPage() {
  return (
    <PublicLegalPage
      title="Privacy Policy"
      updatedAt="2026-08-30"
      updatedLabel="August 30, 2026"
      sections={SECTIONS}
    />
  );
}
