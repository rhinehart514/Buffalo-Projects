import Link from "next/link";
import type { ReactNode } from "react";

import {
  formatGuideDate,
  guideModifiedAt,
} from "@/components/public/guides/guideDates";
import reading from "@/components/public/PublicReading.module.css";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { cn } from "@/lib/utils";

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
    <article className={cn("bp-system", reading["page"])}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className={reading["header"]}>
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className={reading["title"]}>{title}</h1>
          <p className={reading["introduction"]}>{answer}</p>
        </div>
        <div className="border-t border-[var(--bp-border-strong)] pt-4 lg:border-t-0 lg:pt-0">
          <p className="eyebrow">Last reviewed</p>
          <p className="mt-3 text-[13px] text-[var(--bp-text)]">{reviewed}</p>
          {listingsCheckedAt ? (
            <>
              <p className="eyebrow mt-4">Listings checked</p>
              <p className="mt-3 text-[13px] text-[var(--bp-text)]">
                {formatGuideDate(listingsCheckedAt)}
              </p>
            </>
          ) : null}
          <p className="mt-4 text-[12px] leading-5 text-[var(--bp-text-muted)]">
            Published by Buffalo Projects. Source-linked guidance for Buffalo
            and Western New York.
          </p>
        </div>
      </header>

      <div className="mt-16 max-w-[68ch] space-y-12 text-[16px] leading-8 text-[var(--bp-text-muted)]">
        {children}
      </div>

      <section
        className="mt-16 max-w-[68ch] border-t border-[var(--bp-border)] pt-8"
        aria-labelledby="guide-faq"
      >
        <h2
          id="guide-faq"
          className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]"
        >
          Direct answers
        </h2>
        <dl className="mt-5">
          {faqs.map((faq) => (
            <div
              key={faq.question}
              className="border-b border-[var(--bp-border)] py-5"
            >
              <dt className="text-[14px] font-semibold text-[var(--bp-text)]">
                {faq.question}
              </dt>
              <dd className="mt-2 text-[15px] leading-7 text-[var(--bp-text-muted)]">
                {faq.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        className="mt-12 max-w-[68ch] border-t border-[var(--bp-border)] pt-8"
        aria-labelledby="guide-sources"
      >
        <h2
          id="guide-sources"
          className="text-[20px] font-semibold text-[var(--bp-text)]"
        >
          Sources and useful next steps
        </h2>
        <ul className="mt-4 space-y-3 text-[14px] leading-6 text-[var(--bp-text-muted)]">
          {sources.map((source) => (
            <li key={source.href}>
              {source.href.startsWith("/") ? (
                <Link
                  href={source.href}
                  className="focus-blue inline-flex min-h-6 items-center text-[var(--bp-text)] underline decoration-[var(--bp-border-strong)] underline-offset-4 hover:text-[var(--bp-signal-selected)]"
                >
                  {source.label}
                </Link>
              ) : (
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-blue inline-flex min-h-6 items-center text-[var(--bp-text)] underline decoration-[var(--bp-border-strong)] underline-offset-4 hover:text-[var(--bp-signal-selected)]"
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
  );
}
