import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Mentors — Buffalo Projects";
const DESCRIPTION =
  "Vouch for the people you watched ship. Contribution, outcome, relationship — on the record. Free for mentors and recruiters.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/mentors`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: { canonical: `${SITE_URL}/mentors` },
  robots: { index: true, follow: true },
};

export default function MentorsLandingPage() {
  return (
    <div className="bg-background text-foreground">
      {/* HERO */}
      <section>
        <div className="mx-auto flex min-h-[72vh] max-w-[1100px] flex-col justify-center px-6 pt-20 md:px-10 md:pt-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Mentors & recruiters
          </p>
          <h1 className="mt-6 text-[56px] font-semibold leading-[0.98] tracking-[-0.035em] text-foreground sm:text-[88px] md:text-[112px]">
            <span className="block">Vouch for the people</span>
            <span className="block">you watched ship.</span>
          </h1>
          <p className="mt-8 max-w-[44ch] text-[17px] leading-[1.5] text-foreground-secondary md:text-[19px]">
            On the record. Three short fields that carry more weight than a
            skill endorsement ever will. Free, no plan, no seats.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signin">Sign in to vouch</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/discover">
                Find a student you&rsquo;ve worked with
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ANATOMY OF A VOUCH */}
      <section className="border-t border-glass-border">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.45fr_1fr] md:gap-20">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Anatomy of a vouch
              </p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[36px]">
                Three fields. No fluff.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.55] text-foreground-secondary">
                Buffalo vouches are structured. They&rsquo;re harder to fake
                than a LinkedIn endorsement and easier to read than a letter of
                rec.
              </p>
            </div>
            <dl className="divide-y divide-glass-border">
              {VOUCH_FIELDS.map((f) => (
                <div
                  key={f.label}
                  className="grid grid-cols-[120px_1fr] gap-6 py-5 first:pt-0 last:pb-0"
                >
                  <dt className="font-mono text-[12px] uppercase tracking-[0.16em] text-foreground">
                    {f.label}
                  </dt>
                  <dd className="text-[14px] leading-6 text-foreground-secondary">
                    {f.body}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* SAMPLE VOUCH */}
      <section className="border-t border-glass-border bg-foreground/[0.02]">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Sample
          </p>
          <h2 className="mt-5 max-w-[20ch] text-[28px] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[36px]">
            What it looks like on a profile.
          </h2>

          <div className="mt-10 max-w-[760px] rounded-shell border border-glass-border bg-background px-6 py-6">
            <p className="text-[15px] leading-7 text-foreground">
              &ldquo;Owned the auth + onboarding rewrite end to end. Cut signup
              time from 40s to under 8s and shipped through the launch
              freeze.&rdquo;
            </p>
            <div className="mt-5 grid gap-4 text-[12px] text-foreground-secondary sm:grid-cols-3">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                  Contribution
                </span>
                Rebuilt auth + onboarding flow
              </div>
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                  Outcome
                </span>
                Signup &minus;80%, shipped before launch
              </div>
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                  Relationship
                </span>
                Direct manager
              </div>
            </div>
            <p className="mt-5 text-[12px] font-medium text-foreground">
              Mara Chen{" "}
              <span className="font-normal text-foreground-secondary">
                / Eng manager, Notable
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-t border-glass-border">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            How it works
          </p>
          <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[36px]">
            Two ways in.
          </h2>

          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border md:grid-cols-2">
            <div className="bg-background p-8">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Token link
              </p>
              <h3 className="mt-5 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-foreground">
                A student sends you a one-time vouch link.
              </h3>
              <p className="mt-3 text-[14px] leading-[1.55] text-foreground-secondary">
                No account needed. Fill three fields, sign your name, done.
                Lives on their proof page forever.
              </p>
            </div>
            <div className="bg-background p-8">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Account
              </p>
              <h3 className="mt-5 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-foreground">
                Follow builders. Get pinged when they ship.
              </h3>
              <p className="mt-3 text-[14px] leading-[1.55] text-foreground-secondary">
                Open someone&rsquo;s proof page, tap{" "}
                <span className="font-medium text-foreground">Follow</span>,
                and every time they publish a milestone you get an email.
                Manage everyone you follow at{" "}
                <Link
                  href="/app/network"
                  className="font-mono underline-offset-2 hover:underline"
                >
                  /app/network
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* AGENT NOTE */}
      <section className="border-t border-glass-border bg-foreground/[0.03]">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <div className="grid gap-10 md:grid-cols-[0.55fr_1fr] md:items-center md:gap-16">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                For recruiter assistants
              </p>
              <h2 className="mt-5 text-[24px] font-semibold leading-[1.1] tracking-[-0.02em] text-foreground sm:text-[28px]">
                Vouches are structured for your agent, too.
              </h2>
            </div>
            <p className="text-[14.5px] leading-[1.6] text-foreground-secondary">
              Every vouch is in the JSON profile alternate, every proof page is
              MCP-reachable. If you&rsquo;re using Claude or Cursor to source
              candidates,{" "}
              <Link
                href="/agents"
                className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
              >
                read the agent integration guide
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-glass-border">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <h2 className="max-w-[18ch] text-[40px] font-semibold leading-[1.05] tracking-[-0.025em] text-foreground sm:text-[56px] md:text-[64px]">
            Watched someone ship? Vouch for them.
          </h2>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signin">Sign in</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/discover">Find a student in Discover</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

const VOUCH_FIELDS = [
  {
    label: "Contribution",
    body: "What they actually did. The scope of their hand on the work, in plain English.",
  },
  {
    label: "Outcome",
    body: "What changed because of it. Numbers preferred, claims accepted.",
  },
  {
    label: "Relationship",
    body: "How you know. Manager, faculty, teammate, client, peer.",
  },
];
