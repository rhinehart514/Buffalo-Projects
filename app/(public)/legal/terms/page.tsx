import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service • Buffalo Projects",
  description: "Terms of Service for Buffalo Projects.",
};

const SECTIONS: { heading: string; body: string }[] = [
  {
    heading: "The basics",
    body: "Buffalo Projects is free. No paid tiers, no hidden fees. You own your content. We host and display it.",
  },
  {
    heading: "What you can do",
    body: "Create a project page, log your work, collect vouches, and share your link. Build in public or keep it private. Use the platform for any legitimate builder, operator, or student work.",
  },
  {
    heading: "What you can't do",
    body: "Impersonate someone else. Post vouch content you didn't write. Scrape the platform. Use it to spam or harass.",
  },
  {
    heading: "Your content",
    body: "You own everything you post. By using Buffalo Projects you grant us a license to display it on your public project page. We don't claim ownership.",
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
    <div className="mx-auto max-w-[720px] px-5 py-20 md:px-8">
      <h1 className="font-display text-[28px] font-bold leading-tight text-[#EAEDF3]">
        Terms of Service
      </h1>
      <p className="mt-2 font-body text-[12px] text-[#5C6078]">
        Last updated April 1, 2026
      </p>
      <div
        className="mt-6 border-t"
        style={{ borderColor: "rgba(255,255,255,0.032)" }}
      />
      <div className="mt-6 space-y-8">
        {SECTIONS.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-[18px] font-semibold text-[#EAEDF3]">
              {section.heading}
            </h2>
            <p
              className="mt-3 font-body text-[14px] text-[#8B8FA5]"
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
