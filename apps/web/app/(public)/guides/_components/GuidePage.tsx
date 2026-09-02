import Link from "next/link";
import type { ReactNode } from "react";

import { serializeJsonLd } from "@/lib/jsonLd";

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
        dateModified: reviewedAt,
        author: { "@id": "https://buffaloprojects.com/#organization" },
        publisher: { "@id": "https://buffaloprojects.com/#organization" },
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
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Buffalo Projects",
            item: "https://buffaloprojects.com/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: title,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[1180px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className="grid gap-8 border-t-4 border-[var(--bp-signal-active)] pt-8 lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-20">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-text-faint)]">
            {eyebrow}
          </p>
          <h1 className="mt-5 max-w-[900px] text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] text-[var(--bp-text)] sm:text-[68px]">
            {title}
          </h1>
          <p className="mt-7 max-w-[68ch] border-l-2 border-[var(--bp-signal-active)] pl-5 text-[18px] leading-8 text-[var(--bp-text)] sm:text-[20px]">
            {answer}
          </p>
        </div>
        <aside className="border-t border-[var(--bp-border-strong)] pt-4 lg:border-t-0 lg:pt-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--bp-text-faint)]">
            Last reviewed
          </p>
          <p className="mt-3 text-[13px] text-[var(--bp-text)]">{reviewed}</p>
          <p className="mt-4 text-[12px] leading-5 text-[var(--bp-text-muted)]">
            Published by Buffalo Projects. Source-linked guidance for Buffalo
            and Western New York.
          </p>
        </aside>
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
              <dd className="mt-2 text-[13px] leading-6 text-[var(--bp-text-muted)]">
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
        <ul className="mt-4 space-y-3 text-[12px] leading-5 text-[var(--bp-text-muted)]">
          {sources.map((source) => (
            <li key={source.href}>
              {source.href.startsWith("/") ? (
                <Link
                  href={source.href}
                  className="focus-blue text-[var(--bp-text)] underline decoration-[var(--bp-border-strong)] underline-offset-4 hover:text-[var(--bp-signal-selected)]"
                >
                  {source.label}
                </Link>
              ) : (
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-blue text-[var(--bp-text)] underline decoration-[var(--bp-border-strong)] underline-offset-4 hover:text-[var(--bp-signal-selected)]"
                >
                  {source.label} ↗
                </a>
              )}{" "}
              — {source.note}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
