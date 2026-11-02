import Link from "next/link";
import type { ReactNode } from "react";

import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";

type LegalSection = {
  heading: string;
  body: string;
};

export function PublicLegalPage({
  title,
  path,
  description,
  updatedAt,
  updatedLabel,
  sections,
  children,
}: {
  title: string;
  path: string;
  description: string;
  updatedAt: string;
  updatedLabel: string;
  sections: readonly LegalSection[];
  children?: ReactNode;
}) {
  const structuredData = webPageJsonLd({
    url: `https://buffaloprojects.com${path}`,
    name: title,
    description,
    dateModified: updatedAt,
  });
  return (
    <article
      data-slot="public-legal-page"
      className="bp-system mx-auto min-h-[calc(100dvh-3.5rem)] w-full max-w-[900px] bg-[var(--bp-field)] px-6 pb-6 pt-6 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-6 sm:pb-6 sm:pt-6"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <header className="pt-6">
        <Link
          href="/"
          className="focus-blue text-[12px] font-medium text-[var(--bp-text-muted)] underline decoration-[var(--bp-border)] underline-offset-4 hover:text-[var(--bp-text)]"
        >
          Buffalo Projects
        </Link>
        <h1 className="mt-6 max-w-[12ch] [font-family:var(--bp-type-display)] text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--bp-text)] sm:text-[56px]">
          {title}
        </h1>
        <p className="mt-6 text-[13px] text-[var(--bp-text-muted)]">
          Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
        </p>
      </header>

      <div className="mt-10 border-t border-[var(--bp-border)] sm:mt-14">
        {sections.map((section) => (
          <section
            key={section.heading}
            className="grid gap-4 border-b border-[var(--bp-border)] py-6 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-10 sm:py-6"
          >
            <h2 className="text-[17px] font-semibold leading-[1.3] text-[var(--bp-text)]">
              {section.heading}
            </h2>
            <p className="max-w-[var(--bp-measure-reading)] text-[14px] leading-7 text-[var(--bp-text-muted)]">
              {section.body}
            </p>
          </section>
        ))}
      </div>
      {children}
    </article>
  );
}
