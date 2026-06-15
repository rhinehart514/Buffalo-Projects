import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service • Buffalo Projects",
  description: "Terms of Service for Buffalo Projects.",
};

const SECTIONS: { heading: string; body: string }[] = [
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
    body: "We can suspend accounts that violate these terms. You can delete your account at any time — no questions asked.",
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
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-[720px] px-6 py-20 md:px-8">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-5 text-balance text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground md:text-[36px]">
        Terms of Service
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
