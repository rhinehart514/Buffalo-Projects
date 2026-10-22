import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "next-view-transitions";

import {
  PAY_LABELS,
  SEASON_LABELS,
  WORK_MODE_LABELS,
  YEAR_LABELS,
} from "../labels";

import { ButtonLink } from "@/components/ui/Button";
import { approvedInternshipOffers } from "@/jobs/internshipOffers/published";
import type { PublicInternshipOffer } from "@/jobs/internshipOffers/schema";
import { STUDY_AREAS, studyAreaBySlug } from "@/jobs/studyAreas";
import {
  internshipSections,
  type SectionOpening,
} from "@/services/internshipSections";

interface Props {
  params: Promise<{ area: string }>;
}

export const revalidate = 300;

export function generateStaticParams() {
  return STUDY_AREAS.map(({ slug }) => ({ area: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const area = studyAreaBySlug((await params).area);
  if (!area) {
    return { title: "Internships not found" };
  }
  const title = `${area.label} internships in Buffalo`;
  const description = `${area.blurb} Internships and first jobs in Buffalo and Western New York, no account needed.`;
  const url = `https://buffaloprojects.com/internships/${area.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: "Buffalo Projects" },
  };
}

function OpeningList({ openings }: { openings: readonly SectionOpening[] }) {
  return (
    <ul className="mt-6 grid gap-3">
      {openings.map((opening) => (
        <li key={opening.id} className="rounded-lg border border-border p-5">
          <h3 className="text-[16px] font-semibold">
            <Link
              href={opening.path}
              className="underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              {opening.title}
            </Link>
          </h3>
          <p className="mt-1 text-[14px] text-foreground-secondary">
            {[opening.employer, opening.city].filter(Boolean).join(" · ")}
          </p>
          {opening.deadline ? (
            <p className="mt-2 text-[13px]">Apply by {opening.deadline}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function OfferList({ offers }: { offers: readonly PublicInternshipOffer[] }) {
  return (
    <ul className="mt-6 grid gap-3">
      {offers.map((offer) => {
        const href = offer.postingUrl ?? offer.companySite;
        return (
          <li key={offer.id} className="rounded-lg border border-border p-5">
            <p className="text-[12px] uppercase tracking-wide text-foreground-secondary">
              Offered directly to Buffalo students
            </p>
            <h3 className="mt-1 text-[16px] font-semibold">
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                {offer.title}
              </a>
            </h3>
            <p className="mt-1 text-[14px] text-foreground-secondary">
              {[
                offer.company,
                offer.location,
                WORK_MODE_LABELS[offer.workMode],
                `${SEASON_LABELS[offer.season]} ${offer.startYear}`,
                offer.payDetail
                  ? `${PAY_LABELS[offer.pay]}, ${offer.payDetail}`
                  : PAY_LABELS[offer.pay],
              ].join(" · ")}
            </p>
            <p className="mt-3 text-[14px] leading-[1.6]">{offer.summary}</p>
            <p className="mt-3 text-[13px] text-foreground-secondary">
              For {offer.years.map((year) => YEAR_LABELS[year]).join(", ")}
              {offer.applyBy ? ` · Apply by ${offer.applyBy}` : ""}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default async function InternshipAreaPage({ params }: Props) {
  const area = studyAreaBySlug((await params).area);
  if (!area) {
    notFound();
  }
  const section = internshipSections().sections.find(
    (candidate) => candidate.slug === area.slug,
  );
  const offers = (await approvedInternshipOffers()).filter(
    (offer) => offer.area === area.slug,
  );
  const internships = section?.internships ?? [];
  const earlyCareer = section?.earlyCareer ?? [];
  const empty = internships.length === 0 && offers.length === 0;

  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 pb-12 pt-20 md:px-10 md:pt-28">
          <ButtonLink variant="ghost" render={<Link href="/internships" />}>
            ← All sections
          </ButtonLink>
          <p className="eyebrow mt-8">Internships</p>
          <h1 className="mt-5 max-w-[20ch] text-balance text-[40px] font-semibold leading-[1.05] sm:text-[56px]">
            {area.label}
          </h1>
          <p className="mt-6 max-w-[64ch] text-[16px] leading-[1.65] text-foreground-secondary">
            {area.blurb} In Buffalo and Western New York, checked against each
            employer&apos;s own posting.
          </p>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 py-12 md:px-10">
          <h2 className="text-[24px] font-semibold">Internships</h2>
          {offers.length > 0 ? <OfferList offers={offers} /> : null}
          {internships.length > 0 ? (
            <OpeningList openings={internships} />
          ) : null}
          {empty ? (
            <p className="mt-4 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
              Nothing open in this section yet. We add new postings every week,
              and companies can offer one directly.
            </p>
          ) : null}
        </div>
      </section>

      {earlyCareer.length > 0 ? (
        <section className="border-b border-border">
          <div className="mx-auto max-w-[1040px] px-6 py-12 md:px-10">
            <h2 className="text-[24px] font-semibold">First jobs</h2>
            <p className="mt-3 max-w-[66ch] text-[15px] text-foreground-secondary">
              Entry-level roles that ask for two years of experience or less.
            </p>
            <OpeningList openings={earlyCareer} />
          </div>
        </section>
      ) : null}

      <section>
        <div className="mx-auto max-w-[1040px] px-6 py-12 md:px-10">
          <h2 className="text-[24px] font-semibold">
            Hiring {area.label.toLowerCase()} interns?
          </h2>
          <p className="mt-3 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
            Offer one in a couple of minutes. It shows up here once a person
            checks it.
          </p>
          <div className="mt-6">
            <ButtonLink
              render={<Link href={`/internships/offer?area=${area.slug}`} />}
            >
              Offer an internship
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
