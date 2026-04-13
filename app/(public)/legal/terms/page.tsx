import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service • Buffalo Projects",
  description: "Terms of Service for Buffalo Projects.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-20">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground mb-2">
        Terms of Service
      </h1>
      <p className="text-sm text-muted-foreground mb-10">
        Last updated: April 13, 2026
      </p>

      <div className="prose prose-invert prose-sm max-w-none space-y-6 text-muted-foreground [&_h2]:text-foreground [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:mt-8 [&_h2]:mb-3">
        <h2>1. What Buffalo Projects Is</h2>
        <p>
          Buffalo Projects is a free, open source platform that helps students
          and builders in Western New York showcase their work, collect peer
          vouches, and discover local opportunities. By creating an account, you
          agree to these terms.
        </p>

        <h2>2. Your Account</h2>
        <p>
          You must provide accurate information when signing up. You are
          responsible for your account credentials. One account per person.
        </p>

        <h2>3. Your Content</h2>
        <p>
          You own everything you post — project descriptions, annotations, work
          entries, profile information. By posting it on Buffalo Projects, you
          grant us a license to display it on the platform and in open graph
          previews. You can delete your content or account at any time by
          contacting us.
        </p>

        <h2>4. Acceptable Use</h2>
        <p>
          Do not use Buffalo Projects to post spam, misleading information, or
          content that violates others&apos; rights. Do not attempt to access
          other users&apos; accounts or data. Do not scrape the platform at
          scale without permission.
        </p>

        <h2>5. GitHub Integration</h2>
        <p>
          When you connect GitHub, we read your public repository data (commit
          activity, languages, stars, repo names) to populate your builder page.
          We do not write to your repositories or access private repos unless
          you explicitly grant that permission.
        </p>

        <h2>6. Opportunities</h2>
        <p>
          Opportunities listed on Buffalo Projects are curated from public
          sources or submitted by organizations. We do not guarantee the
          accuracy, availability, or outcome of any listed opportunity. Apply at
          your own discretion.
        </p>

        <h2>7. Availability</h2>
        <p>
          Buffalo Projects is provided as-is. We aim to keep it running but
          cannot guarantee uptime. We may modify or discontinue features with
          reasonable notice.
        </p>

        <h2>8. Termination</h2>
        <p>
          We may suspend or terminate accounts that violate these terms. You may
          delete your account at any time.
        </p>

        <h2>9. Changes</h2>
        <p>
          We may update these terms. Continued use after changes constitutes
          acceptance. We will note the date of the last update at the top of
          this page.
        </p>

        <h2>10. Contact</h2>
        <p>
          Questions about these terms? Reach us at{" "}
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
