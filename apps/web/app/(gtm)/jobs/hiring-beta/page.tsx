import type { Metadata } from "next";
import Link from "next/link";

import { BusinessHiringBetaForm } from "./BusinessHiringBetaForm";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Private hiring MCP beta for Buffalo businesses";
const DESCRIPTION =
  "Request a private Buffalo Projects beta test for finding local candidates through evidence they chose to share.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/jobs/hiring-beta` },
  robots: { index: false, follow: true },
};

const TEST_STEPS = [
  [
    "01",
    "Bring one real role",
    "Tell us the result the person needs to produce.",
  ],
  [
    "02",
    "Search shared work",
    "The private MCP uses public or explicitly shared builder evidence—not scraped contact lists.",
  ],
  [
    "03",
    "Choose who to meet",
    "You receive evidence and open questions. You make every hiring decision.",
  ],
] as const;

export default function BusinessHiringBetaPage() {
  return (
    <main className="min-h-screen bg-black text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto w-full max-w-[1180px] px-5 py-5 sm:px-8 sm:py-8">
          <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
            <span>Buffalo Projects / Jobs / Hiring beta</span>
            <span>Private test · August 2026</span>
          </div>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-[1180px] gap-12 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,0.82fr)_minmax(480px,1.18fr)] lg:gap-20 lg:py-20">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-blue-300">
            Buffalo business beta
          </p>
          <h1 className="mt-5 max-w-[700px] text-[42px] font-semibold leading-[0.96] tracking-[-0.05em] text-foreground sm:text-[58px]">
            Find people by the work they can show.
          </h1>
          <p className="mt-6 max-w-[58ch] text-[15px] leading-7 text-foreground-secondary">
            We’re selecting a few Buffalo-area businesses to test a private MCP
            that helps an AI assistant surface local people worth a first
            conversation—along with the evidence and unknowns behind each
            result.
          </p>

          <div className="mt-10 border-t border-border">
            {TEST_STEPS.map(([number, title, description]) => (
              <div
                key={number}
                className="grid grid-cols-[36px_minmax(0,1fr)] gap-4 border-b border-border py-5"
              >
                <span className="font-mono text-[10px] text-foreground-tertiary">
                  {number}
                </span>
                <div>
                  <h2 className="text-[14px] font-medium text-foreground">
                    {title}
                  </h2>
                  <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-[11px] leading-5 text-foreground-tertiary">
            <p>
              This beta does not identify a “best” employee, rank protected
              traits, share private profiles, or contact anyone automatically.
            </p>
            <Link
              href="/jobs"
              className="focus-blue mt-4 inline-flex min-h-11 items-center text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
            >
              Browse Buffalo jobs
            </Link>
          </div>
        </div>

        <div className="lg:border-l lg:border-border lg:pl-12">
          <div className="border-b border-border pb-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-tertiary">
              One role · about two minutes
            </p>
            <h2 className="mt-3 text-[26px] font-medium tracking-[-0.025em] text-foreground">
              Request a test
            </h2>
            <p className="mt-2 text-[12px] leading-5 text-foreground-secondary">
              Selected businesses will get a short setup conversation before any
              private MCP access is enabled.
            </p>
          </div>
          <div className="pt-6">
            <BusinessHiringBetaForm />
          </div>
        </div>
      </section>
    </main>
  );
}
