import type { Metadata } from "next";

import { OfferForm } from "./OfferForm";

import { STUDY_AREAS } from "@/jobs/studyAreas";

const DESCRIPTION =
  "Offer an internship to Buffalo students. Free, no account. A person checks each offer before it shows.";

export const metadata: Metadata = {
  title: "Offer an internship",
  description: DESCRIPTION,
  alternates: { canonical: "https://buffaloprojects.com/internships/offer" },
  openGraph: {
    title: "Offer an internship",
    description: DESCRIPTION,
    url: "https://buffaloprojects.com/internships/offer",
    siteName: "Buffalo Projects",
  },
};

export default function OfferInternshipPage() {
  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-border">
        <div className="mx-auto max-w-[760px] px-6 pb-12 pt-20 md:px-10 md:pt-28">
          <p className="eyebrow">For Buffalo companies</p>
          <h1 className="mt-5 text-balance text-[40px] font-semibold leading-[1.05] sm:text-[56px]">
            Offer an internship.
          </h1>
          <p className="mt-6 text-[16px] leading-[1.65] text-foreground-secondary">
            It takes a couple of minutes and costs nothing. A person at Buffalo
            Projects checks every offer, then it shows up in the right student
            section, in the open internships API, and in the AI tools that read
            it. Your email is only for that check and is never shown.
          </p>
        </div>
      </section>
      <section>
        <div className="mx-auto max-w-[760px] px-6 py-12 md:px-10">
          <OfferForm
            areas={STUDY_AREAS.map(({ slug, label }) => ({ slug, label }))}
          />
        </div>
      </section>
    </div>
  );
}
