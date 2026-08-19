import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

const SECTIONS: { heading: string; body: string }[] = [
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
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[720px] px-6 py-20 md:px-8">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-5 text-balance text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground md:text-[36px]">
        Privacy Policy
      </h1>
      <p className="mt-3 text-xs text-foreground-tertiary">
        Last updated August 19, 2026
      </p>
      <div className="mt-8 border-t border-border" />
      <div className="mt-8 flex flex-col gap-8">
        {SECTIONS.map((section) => (
          <section key={section.heading}>
            <h2 className="text-[17px] font-semibold leading-[1.3] text-foreground">
              {section.heading}
            </h2>
            <p className="mt-3 text-sm leading-7 text-foreground-secondary">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
