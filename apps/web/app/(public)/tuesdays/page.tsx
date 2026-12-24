import type { CohortGroup } from "@buffalo/schema";
import type { Metadata } from "next";

import styles from "./Tuesdays.module.css";

import { SendLink } from "@/components/common/SendLink";
import { ReadPage } from "@/components/patterns/ReadPage";
import { RecordActions } from "@/components/patterns/RecordActions";
import { ButtonLink } from "@/components/ui/Button";
import { isCohortInterestEnabled } from "@/incubator/interestAvailability";
import { NextNightDate } from "@/incubator/ui/NextNightDate";
import { TuesdayNightsSignup } from "@/incubator/ui/TuesdayNightsSignup";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { AddToProject } from "@/profile/projects/AddToProject";
import { SaveButton } from "@/saved/SaveButton";

const SITE_URL = PUBLIC_SITE_URL;
const PATH = WEEKLY_COHORT_NIGHT.path;
const HEADING = `Tuesday nights at ${WEEKLY_COHORT_NIGHT.place}`;
const TITLE = `${HEADING} | Buffalo Projects`;
const DESCRIPTION = `Builders and Buffalo business people meet every Tuesday, ${WEEKLY_COHORT_NIGHT.hours}, at 469 Franklin in Buffalo. Free, no sign-up.`;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: PATH,
  share: {
    title: TITLE,
    description: DESCRIPTION,
    // The opengraph-image next to this page is the preview: the next night.
    image: null,
    locale: "en_US",
  },
});

/** Said once on the page and once in its FAQ data, in the same words. */
const questions = [
  {
    question: "What happens on Tuesday nights?",
    answer:
      "Everyone says what got done and what’s next, then there’s open time for feedback. Bring what you’re building or a problem to work through. No selling.",
  },
  {
    question: "Where is it?",
    answer: `${WEEKLY_COHORT_NIGHT.address}. Holiday weeks are skipped.`,
  },
] as const;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}${PATH}#webpage`,
      url: `${SITE_URL}${PATH}`,
      name: TITLE,
      description: DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
      dateModified: "2026-12-15",
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}${PATH}#faq`,
      url: `${SITE_URL}${PATH}`,
      mainEntity: questions.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ],
};

/**
 * Tuesday nights, in the sidebar frame like every page: when and where in
 * one sentence, the next night with what to do about it, one line to get the
 * emails, then what happens there.
 */
export default async function TuesdayNightsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; group?: string }>;
}) {
  const params = await searchParams;
  const groups: CohortGroup[] =
    params.group === "startup" || params.group === "business"
      ? [params.group]
      : [];
  const intakeEnabled = isCohortInterestEnabled();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ReadPage
        crumbs={[{ label: "Buffalo Projects", href: "/" }]}
        title={HEADING}
        lede={
          <p>
            Builders and Buffalo business people, one room,{" "}
            <span className="whitespace-nowrap">
              {WEEKLY_COHORT_NIGHT.hours}
            </span>{" "}
            every Tuesday. Free, no{" "}
            <span className="whitespace-nowrap">sign-up</span>. 469 Franklin is
            independently operated.
          </p>
        }
      >
        <p className={styles["next"]}>
          <NextNightDate />
          {WEEKLY_COHORT_NIGHT.address}
        </p>
        <RecordActions
          primary={
            <ButtonLink href={WEEKLY_COHORT_NIGHT.calendarPath}>
              Add to calendar
            </ButtonLink>
          }
          save={<SaveButton path={PATH} title={HEADING} />}
          send={
            <SendLink kind="event" path={PATH} title={HEADING} label="Send" />
          }
          project={<AddToProject path={PATH} />}
        />
        <section
          id="interest"
          className={styles["signup"]}
          aria-labelledby="tuesdays-email"
        >
          <h2 id="tuesdays-email">Get Tuesday nights by email</h2>
          {intakeEnabled ? (
            <TuesdayNightsSignup
              source={params.from === "map" ? "map" : "landing"}
              groups={groups}
            />
          ) : (
            <p>Email sign-up is paused for now. You can still just come.</p>
          )}
        </section>
        {questions.map(({ question, answer }) => (
          <section key={question} className={styles["question"]}>
            <h2>{question}</h2>
            <p>{answer}</p>
          </section>
        ))}
      </ReadPage>
    </>
  );
}
