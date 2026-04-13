import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy • Buffalo Projects",
  description: "Privacy Policy for Buffalo Projects.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-20">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground mb-2">
        Privacy Policy
      </h1>
      <p className="text-sm text-muted-foreground mb-10">
        Last updated: April 13, 2026
      </p>

      <div className="prose prose-invert prose-sm max-w-none space-y-6 text-muted-foreground [&_h2]:text-foreground [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:mt-8 [&_h2]:mb-3">
        <h2>What We Collect</h2>
        <p>
          When you create an account, we collect your name, email address, and
          password (hashed, never stored in plain text). If you sign up with
          LinkedIn, we receive your name, email, and profile URL from
          LinkedIn&apos;s OAuth flow.
        </p>

        <h2>GitHub Data</h2>
        <p>
          When you connect GitHub, we read your public profile and repository
          data: commit activity, languages used, stars, forks, and repo names.
          This data populates your builder page. We do not access private
          repositories unless you explicitly grant that permission. We do not
          write to your GitHub account.
        </p>

        <h2>What You Post</h2>
        <p>
          Project descriptions, work entries, annotations, and profile
          information you add are stored in our database (Google Firestore). You
          control what is public and what is private through visibility settings
          on your dashboard.
        </p>

        <h2>Analytics</h2>
        <p>
          We use PostHog for product analytics. We track page views and feature
          usage to improve the product. We do not sell your data to third
          parties. View notifications tell you when someone visits your builder
          page — we track view counts, not visitor identities.
        </p>

        <h2>Cookies</h2>
        <p>
          We use a session cookie (<code>buffalo-auth</code>) to keep you signed
          in. We do not use advertising cookies or third-party tracking cookies.
        </p>

        <h2>Data Storage</h2>
        <p>
          Your data is stored in Google Cloud (Firestore) and served through
          Vercel. Both providers maintain SOC 2 compliance. We do not store
          payment information — Buffalo Projects is free.
        </p>

        <h2>Your Rights</h2>
        <p>
          You can export your data, correct inaccuracies, or delete your account
          at any time by contacting us. When you delete your account, we remove
          your builder profile, projects, work entries, and vouches from our
          database.
        </p>

        <h2>Email</h2>
        <p>
          We may send you transactional emails (account confirmation, view
          notifications). We do not send marketing emails without your consent.
          You can opt out of non-essential emails in your dashboard settings.
        </p>

        <h2>Changes</h2>
        <p>
          We may update this policy. We will note the date of the last update at
          the top of this page. Continued use after changes constitutes
          acceptance.
        </p>

        <h2>Contact</h2>
        <p>
          Privacy questions? Reach us at{" "}
          <a
            href="mailto:hello@buffaloprojects.com"
            className="text-primary hover:text-primary/80 transition-colors"
          >
            hello@buffaloprojects.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}
