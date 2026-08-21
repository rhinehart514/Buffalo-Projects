import type { Metadata } from "next";

import { PublicLegalPage } from "@/components/public/PublicLegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

const SECTIONS = [
  {
    heading: "What we collect",
    body: "When you register interest in the Open Cohort, we collect your email address, optional planning answers, and the consent you give us to contact you. Existing account holders may also have a name, GitHub username, and content they previously created. We do not sell your data.",
  },
  {
    heading: "How we use it",
    body: "We use cohort form answers only to plan sessions and send session updates. Map search text may be processed to interpret what you want to find or make. Existing account data continues to support the account features its owner chose to use.",
  },
  {
    heading: "What is public",
    body: "Cohort submissions are not public. For existing accounts, profile and project visibility continues to follow the setting previously selected by the account owner.",
  },
  {
    heading: "Third parties",
    body: "OpenAI processes ordinary-language Map searches and some inherited account synthesis. Google Gemini processes files a person explicitly uploads for extraction. GitHub supports OAuth and sync, Resend delivers email, Vercel hosts the site, and Firebase provides storage and authentication. We do not send these providers data for advertising.",
  },
  {
    heading: "Unsubscribing and deletion",
    body: "Every cohort email includes a removal link. Removing cohort interest deletes the email address, optional answers, and consent fields from the interest record while retaining an opaque suppression record. Existing account holders can delete their account and its data from Settings > Danger Zone.",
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
      updatedAt="2026-08-19"
      updatedLabel="August 19, 2026"
      sections={SECTIONS}
    />
  );
}
