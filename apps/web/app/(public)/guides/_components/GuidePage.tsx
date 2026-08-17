import Link from "next/link";
import type { ReactNode } from "react";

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
  reviewed,
  children,
  faqs,
  sources,
}: {
  eyebrow: string;
  title: string;
  answer: string;
  reviewed: string;
  children: ReactNode;
  faqs: readonly GuideFaq[];
  sources: readonly GuideSource[];
}) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[880px] bg-[#f7f6f2] px-5 pb-20 pt-10 text-[#101522] [box-shadow:0_0_0_100vmax_#f7f6f2] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
          {eyebrow}
        </p>
        <h1 className="mt-5 text-[40px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[60px]">
          {title}
        </h1>
        <p className="mt-7 border-l-2 border-blue-400 pl-5 text-[18px] leading-8 text-foreground sm:text-[20px]">
          {answer}
        </p>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
          Last reviewed {reviewed}
        </p>
      </header>

      <div className="mt-12 space-y-10 text-[15px] leading-7 text-foreground-secondary">
        {children}
      </div>

      <section
        className="mt-14 border-t border-border pt-8"
        aria-labelledby="guide-faq"
      >
        <h2
          id="guide-faq"
          className="text-[26px] font-medium tracking-[-0.02em] text-foreground"
        >
          Direct answers
        </h2>
        <dl className="mt-5">
          {faqs.map((faq) => (
            <div key={faq.question} className="border-b border-border py-5">
              <dt className="text-[14px] font-medium text-foreground">
                {faq.question}
              </dt>
              <dd className="mt-2 text-[13px] leading-6 text-foreground-secondary">
                {faq.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        className="mt-12 border-t border-border pt-8"
        aria-labelledby="guide-sources"
      >
        <h2
          id="guide-sources"
          className="text-[20px] font-medium text-foreground"
        >
          Sources and useful next steps
        </h2>
        <ul className="mt-4 space-y-3 text-[12px] leading-5 text-foreground-secondary">
          {sources.map((source) => (
            <li key={source.href}>
              {source.href.startsWith("/") ? (
                <Link
                  href={source.href}
                  className="focus-blue text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
                >
                  {source.label}
                </Link>
              ) : (
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-blue text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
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
