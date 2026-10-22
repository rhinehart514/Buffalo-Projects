import { Link } from "next-view-transitions";

import { MatchPicker } from "./MatchPicker";

import { ButtonLink } from "@/components/ui/Button";
import type { PublicInternshipOffer } from "@/jobs/internshipOffers/schema";
import { STUDY_AREAS } from "@/jobs/studyAreas";
import type { InternshipSections } from "@/services/internshipSections";

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export function InternshipsScreen({
  sections,
  offers,
}: {
  sections: InternshipSections;
  offers: readonly PublicInternshipOffer[];
}) {
  const offersByArea = new Map<string, number>();
  for (const offer of offers) {
    offersByArea.set(offer.area, (offersByArea.get(offer.area) ?? 0) + 1);
  }
  const internshipTotal =
    sections.sections.reduce(
      (sum, section) => sum + section.internships.length,
      0,
    ) + offers.length;

  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 pb-14 pt-20 md:px-10 md:pb-16 md:pt-28">
          <p className="eyebrow">Internships</p>
          <h1 className="mt-6 max-w-[16ch] text-balance text-[44px] font-semibold leading-[1.02] tracking-normal sm:text-[64px] md:text-[76px]">
            Buffalo internships, by what you study.
          </h1>
          <p className="mt-7 max-w-[64ch] text-[16px] leading-[1.65] text-foreground-secondary md:text-[18px]">
            Internships and first jobs across Buffalo and Western New York, in
            one place. No account and no resume. Pick your year and what you
            study, and nothing about you is saved.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink render={<Link href="#match" />} size="lg">
              Find yours
            </ButtonLink>
            <ButtonLink
              render={<Link href="/internships/offer" />}
              size="lg"
              variant="secondary"
            >
              Offer an internship
            </ButtonLink>
          </div>
        </div>
      </section>

      <section id="areas" className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
          <h2 className="text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Pick your section.
          </h2>
          <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
            {plural(internshipTotal, "internship", "internships")} open right
            now. Sections sort by the work itself, so a tax internship at a
            hotel company shows up under business.
          </p>
          <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sections.sections.map((section) => {
              const direct = offersByArea.get(section.slug) ?? 0;
              return (
                <li key={section.slug}>
                  <Link
                    href={`/internships/${section.slug}`}
                    className="block h-full rounded-lg border border-border p-5 transition-colors hover:border-foreground"
                  >
                    <h3 className="text-[17px] font-semibold">
                      {section.label}
                    </h3>
                    <p className="mt-2 text-[14px] leading-[1.6] text-foreground-secondary">
                      {section.blurb}
                    </p>
                    <p className="mt-4 text-[13px] text-foreground">
                      {plural(
                        section.internships.length + direct,
                        "internship",
                        "internships",
                      )}
                      {" · "}
                      {plural(
                        section.earlyCareer.length,
                        "first job",
                        "first jobs",
                      )}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="match" className="scroll-mt-24 border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
          <h2 className="text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Match in ten seconds.
          </h2>
          <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
            Your picks are used once to sort the list and then dropped. There is
            no place to type your name, school, or anything else about you.
          </p>
          <MatchPicker
            areas={STUDY_AREAS.map(({ slug, label }) => ({ slug, label }))}
          />
        </div>
      </section>

      <section id="companies" className="border-b border-border">
        <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
          <p className="eyebrow">For Buffalo companies</p>
          <h2 className="mt-5 max-w-[24ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
            Hiring interns? Put them in front of Buffalo students.
          </h2>
          <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
            Tell us about the role in a couple of minutes. A person checks it,
            then it shows up in the right section here, in the open API, and in
            the AI tools that read it. Free, no account.
          </p>
          <div className="mt-8">
            <ButtonLink render={<Link href="/internships/offer" />} size="lg">
              Offer an internship
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
