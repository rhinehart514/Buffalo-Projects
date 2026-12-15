import type { ReactNode } from "react";

import { Link } from "@/components/common/Link";
import { DetailHead, DetailPage } from "@/components/patterns/Detail";
import {
  formatGuideDate,
  guideModifiedAt,
} from "@/components/public/guides/guideDates";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";

interface GuideFaq {
  question: string;
  answer: string;
}

interface GuideSource {
  label: string;
  href: string;
  note: string;
}

export function GuidePage({
  eyebrow,
  title,
  answer,
  path,
  reviewed,
  reviewedAt,
  publishedAt,
  listingsCheckedAt,
  children,
  faqs,
  sources,
}: {
  eyebrow: string;
  title: string;
  answer: string;
  path: `/guides/${string}`;
  reviewed: string;
  reviewedAt: string;
  /** When the guide first went live (its first commit), YYYY-MM-DD. */
  publishedAt: string;
  /** Newest source check of live listings the guide shows, if any. */
  listingsCheckedAt?: string | undefined;
  children: ReactNode;
  faqs: readonly GuideFaq[];
  sources: readonly GuideSource[];
}) {
  const pageUrl = `https://buffaloprojects.com${path}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${pageUrl}#article`,
        headline: title,
        description: answer,
        url: pageUrl,
        mainEntityOfPage: pageUrl,
        image: "https://buffaloprojects.com/og-image.png",
        datePublished: publishedAt,
        dateModified: guideModifiedAt(reviewedAt, listingsCheckedAt),
        author: BUFFALO_PROJECTS_ORGANIZATION,
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        inLanguage: "en-US",
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        url: pageUrl,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      },
      breadcrumbList([
        { name: "Buffalo Projects", url: "https://buffaloprojects.com/" },
        { name: title, url: pageUrl },
      ]),
    ],
  };

  return (
    <DetailPage
      trail={[{ label: "Buffalo Projects", href: "/" }, { label: title }]}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <article>
        <p className="eyebrow mb-3">{eyebrow}</p>
        <DetailHead title={title} lede={answer}>
          <p className="text-control text-ink-2">
            Reviewed <span className="text-ink">{reviewed}</span>
            {listingsCheckedAt ? (
              <>
                {" "}
                · Listings checked{" "}
                <span className="text-ink">
                  {formatGuideDate(listingsCheckedAt)}
                </span>
              </>
            ) : null}{" "}
            · Published by Buffalo Projects
          </p>
        </DetailHead>

        <div className="space-y-12 text-ink-2">{children}</div>

        <section className="mt-16" aria-labelledby="guide-faq">
          <h2
            id="guide-faq"
            className="font-display text-title leading-snug tracking-display text-ink"
          >
            Direct answers
          </h2>
          <dl className="mt-3">
            {faqs.map((faq) => (
              <div
                key={faq.question}
                className="border-b border-line py-5 last:border-b-0"
              >
                <dt className="font-medium text-ink">{faq.question}</dt>
                <dd className="mt-2 max-w-(--page-measure) text-ink-2">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-16" aria-labelledby="guide-sources">
          <h2
            id="guide-sources"
            className="font-display text-title leading-snug tracking-display text-ink"
          >
            Sources and useful next steps
          </h2>
          <ul className="mt-4 space-y-3 text-ink-2">
            {sources.map((source) => (
              <li key={source.href}>
                {source.href.startsWith("/") ? (
                  <Link
                    href={source.href}
                    className="focus-blue inline-flex min-h-6 items-center text-ink underline decoration-line-strong underline-offset-4 hover:text-link"
                  >
                    {source.label}
                  </Link>
                ) : (
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-blue inline-flex min-h-6 items-center text-ink underline decoration-line-strong underline-offset-4 hover:text-link"
                  >
                    {source.label} ↗
                  </a>
                )}
                : {source.note}
              </li>
            ))}
          </ul>
        </section>
      </article>
    </DetailPage>
  );
}
