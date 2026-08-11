import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

const SECTIONS: { heading: string; body: string }[] = [
  {
    heading: "What we collect",
    body: "When you register interest in Open Cohorts, we collect your email address, optional planning answers, and the consent you give us to contact you. When a business requests the private hiring beta, we collect its contact name, work email, business name, optional website, hiring timing, role title, role outcome, and contact consent. Existing account holders may also have a name, GitHub username, and content they previously created. We do not sell your data.",
  },
  {
    heading: "How we use it",
    body: "We use cohort form answers only to plan sessions and send session updates. We use business hiring-beta answers only to evaluate, contact, and run that limited beta; a request does not create an account or MCP access. Existing account data continues to support the account features its owner chose to use.",
  },
  {
    heading: "What is public",
    body: "Cohort and business hiring-beta submissions are not public. For existing accounts, profile and project visibility continues to follow the setting previously selected by the account owner. The hiring beta may use only builder information that is public or explicitly shared for that discovery context.",
  },
  {
    heading: "Third parties",
    body: "GitHub (OAuth and sync), Resend (email delivery), Vercel (hosting), Firebase (storage and auth). None of these providers receive your data for advertising.",
  },
  {
    heading: "Unsubscribing and deletion",
    body: "Every cohort email includes a removal link. Removing cohort interest deletes the email address, optional answers, and consent fields from the interest record while retaining an opaque suppression record. A business can ask us to remove its hiring-beta request by emailing hi@buffaloprojects.com. Existing account holders can delete their account and its data from Settings > Danger Zone.",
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
        Last updated August 11, 2026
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
