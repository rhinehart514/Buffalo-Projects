import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

const SECTIONS: { heading: string; body: string }[] = [
  {
    heading: "What we collect",
    body: "We collect your name, email, GitHub username, and content you create (work entries, milestones, project descriptions). We do not sell your data.",
  },
  {
    heading: "How we use it",
    body: "To build and display your project-backed profile. To send you a weekly digest if you opt in. To match you with relevant opportunities.",
  },
  {
    heading: "What's public",
    body: "Your profile at /b/[handle] can be public, link-only, or private. Project page and exports should follow the visibility you choose.",
  },
  {
    heading: "Third parties",
    body: "GitHub (OAuth and sync), Resend (email delivery), Vercel (hosting), Firebase (storage and auth). None of these providers receive your data for advertising.",
  },
  {
    heading: "Your rights",
    body: "Delete your account and all data at any time from Settings > Danger Zone. Export your data via the integrations page.",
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
        Last updated April 1, 2026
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
