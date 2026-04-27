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
    body: "To build and display your project page. To send you a weekly digest if you opt in. To match you with relevant opportunities.",
  },
  {
    heading: "What's public",
    body: "Your project page at /b/[handle] is public by default. You can set it to link-only or private in settings.",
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
      <h1 className="font-display text-[28px] font-bold leading-tight text-[#EAEDF3]">
        Privacy Policy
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
