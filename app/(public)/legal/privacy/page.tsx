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
    body: "Your profile at /b/[handle] can be public, link-only, or private. Project proof and exports should follow the visibility you choose.",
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
    <div className="mx-auto max-w-[720px] px-5 py-20 md:px-8">
      <h1 className="font-display text-[28px] font-bold leading-tight text-foreground">
        Privacy Policy
      </h1>
      <p className="mt-2 font-body text-[12px] text-foreground-tertiary">
        Last updated April 1, 2026
      </p>
      <div className="mt-6 border-t border-glass-border" />
      <div className="mt-6 space-y-8">
        {SECTIONS.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-[18px] font-semibold text-foreground">
              {section.heading}
            </h2>
            <p
              className="mt-3 font-body text-[14px] text-foreground-secondary"
              style={{ lineHeight: 1.7 }}
            >
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
