import type { Metadata } from "next";
import Link from "next/link";

import { Reveal, RevealItem } from "@/components/motion";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Mentors — Buffalo Projects";
const DESCRIPTION =
  "Vouch for the people you watched ship. Contribution, outcome, relationship — on the record, attached to their work for good.";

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
          <p className="eyebrow">Mentors & ecosystem validators</p>
          <h1 className="mt-6 text-[56px] font-semibold leading-[0.98] tracking-normal text-foreground sm:text-[88px] md:text-[112px]">
            <span className="block">Vouch for the people</span>
            <span className="block">you watched ship.</span>
          </h1>
          <p className="mt-8 max-w-[46ch] text-[17px] leading-[1.5] text-foreground-secondary md:text-[19px]">
            On the record. Three short fields — what they did, what changed, how
            you know them — attached to their work for good. Harder to fake than
            a skill endorsement, and it stays where the work lives.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="#how-it-works">How vouching works</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ANATOMY OF A VOUCH */}
      <section className="border-t border-border">
        <Reveal
          whileInView
          className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28"
        >
          <RevealItem>
            <div className="grid gap-12 md:grid-cols-[0.45fr_1fr] md:gap-20">
              <div>
                <p className="eyebrow">Anatomy of a vouch</p>
                <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
                  Three fields. No fluff.
                </h2>
                <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.55] text-foreground-secondary">
                  Buffalo vouches are structured. They&rsquo;re harder to fake
                  than a LinkedIn endorsement and easier to read than a letter
                  of rec.
                </p>
              </div>
              <dl className="divide-y divide-border">
                {VOUCH_FIELDS.map((f) => (
                  <div
                    key={f.label}
                    className="grid grid-cols-[120px_1fr] gap-6 py-5 first:pt-0 last:pb-0"
                  >
                    <dt className="eyebrow-strong">{f.label}</dt>
                    <dd className="text-[14px] leading-6 text-foreground-secondary">
                      {f.body}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </RevealItem>
        </Reveal>
      </section>

      {/* SAMPLE VOUCH */}
      <section className="border-t border-border bg-muted/45">
        <Reveal
          whileInView
          className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28"
        >
          <RevealItem>
            <p className="eyebrow">Sample</p>
            <h2 className="mt-5 max-w-[20ch] text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
              What it looks like on a profile.
            </h2>

            <Card variant="panel" padding="xl" className="mt-10 max-w-[760px]">
              <CardContent>
                <p className="eyebrow-strong text-foreground-tertiary">
                  Illustration — not a real vouch
                </p>
                <p className="mt-4 text-[15px] leading-7 text-foreground">
                  &ldquo;[A sentence in your own words about what they did and
                  why it mattered. You write this part.]&rdquo;
                </p>
                <div className="grid gap-4 text-[12px] text-foreground-secondary sm:grid-cols-3">
                  <div>
                    <CardMeta>Contribution</CardMeta>
                    What they actually did
                  </div>
                  <div>
                    <CardMeta>Outcome</CardMeta>
                    What changed because of it
                  </div>
                  <div>
                    <CardMeta>Relationship</CardMeta>
                    How you know them
                  </div>
                </div>
                <p className="text-[12px] font-medium text-foreground">
                  Your name{" "}
                  <span className="font-normal text-foreground-secondary">
                    / how you know them
                  </span>
                </p>
              </CardContent>
            </Card>
          </RevealItem>
        </Reveal>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        className="border-t border-border scroll-mt-24"
      >
        <Reveal
          whileInView
          className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28"
        >
          <RevealItem>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
              It starts with their link.
            </h2>

            <div className="mt-10 grid gap-3 md:grid-cols-2">
              <Card variant="panel" padding="xl">
                <CardHeader>
                  <CardMeta>Token link</CardMeta>
                  <CardTitle as="h3" className="text-[20px]">
                    A builder sends you a one-time vouch link.
                  </CardTitle>
                  <CardDescription className="text-[14px]">
                    No account needed. Fill three fields, sign your name, done.
                    Lives on their page forever.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card variant="panel" padding="xl">
                <CardHeader>
                  <CardMeta>No link yet?</CardMeta>
                  <CardTitle as="h3" className="text-[20px]">
                    Ask the person you watched ship.
                  </CardTitle>
                  <CardDescription className="text-[14px]">
                    Builders generate a vouch link from any project in seconds.
                    If someone you&rsquo;ve worked with is on Buffalo Projects,
                    ask them to send you one.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </RevealItem>
        </Reveal>
      </section>

      {/* WHY A VOUCH CARRIES WEIGHT */}
      <section className="border-t border-border bg-muted/45">
        <Reveal
          whileInView
          className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24"
        >
          <RevealItem>
            <div className="grid gap-10 md:grid-cols-[0.55fr_1fr] md:items-start md:gap-16">
              <div>
                <p className="eyebrow">Why it matters</p>
                <h2 className="mt-5 text-[24px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[28px]">
                  Some work can&rsquo;t prove itself.
                </h2>
              </div>
              <p className="text-[14.5px] leading-[1.6] text-foreground-secondary">
                Code is self-evident — a repo or a live URL speaks for itself. A
                lot of real work doesn&rsquo;t: hardware that shipped, a civic
                project that landed, an operator&rsquo;s call that paid off, a
                doc that moved a decision. For that work, a named person who was
                there saying what happened is the part that can&rsquo;t be
                faked. Your vouch is the witness on the record.
              </p>
            </div>
          </RevealItem>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="border-t border-border">
        <Reveal
          whileInView
          className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28"
        >
          <RevealItem>
            <h2 className="max-w-[18ch] text-[40px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[56px] md:text-[64px]">
              Watched someone ship? Vouch for them.
            </h2>
            <p className="mt-10 max-w-[46ch] text-[16px] leading-[1.55] text-foreground-secondary">
              Ask them to send you their vouch link. Three fields, two minutes,
              no account needed — and it lives on their page for good.
            </p>
          </RevealItem>
        </Reveal>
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
