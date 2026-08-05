import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

const SECTIONS: { heading: string; body: string }[] = [
  {
    heading: "What we collect",
    body: "When you help choose an in-person cohort date, we collect your email address, your optional note about what you want to explore, and the consent you give us to contact you. Existing account holders may also have a name, GitHub username, and content they previously created. We do not sell your data.",
  },
  {
    heading: "How we use it",
    body: "We use your cohort form answers only to plan sessions and send session updates. Sharing your availability records your interest; dates and invitations are confirmed separately when the schedule is ready. Existing account data continues to support the account features its owner chose to use.",
  },
  {
    heading: "What is public",
    body: "Cohort form submissions are not public. For existing accounts, profile and project visibility continues to follow the setting previously selected by the account owner.",
  },
  {
    heading: "Third parties",
    body: "GitHub (OAuth and sync), Resend (email delivery), Vercel (hosting), Firebase (storage and auth). None of these providers receive your data for advertising.",
  },
  {
    heading: "Unsubscribing and deletion",
    body: "Every cohort email includes a removal link. Removing your interest deletes the email address, optional note, and consent fields from the interest record. We keep only an opaque suppression record so the same address is not accidentally contacted again. Existing account holders can delete their account and its data from Settings > Danger Zone.",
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
        Last updated July 31, 2026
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
