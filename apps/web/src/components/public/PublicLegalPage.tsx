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
      className="bp-system mx-auto min-h-[calc(100dvh-3.5rem)] w-full max-w-225 bg-canvas px-6 pb-6 pt-6 text-ink [box-shadow:0_0_0_100vmax_var(--color-canvas)] [clip-path:inset(0_-100vmax)] sm:px-6 sm:pb-6 sm:pt-6"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <header className="pt-6">
        <Link
          href="/"
          className="focus-blue text-meta font-medium text-ink-2 underline decoration-line underline-offset-4 hover:text-ink"
        >
          Buffalo Projects
        </Link>
        <h1 className="mt-6 max-w-[12ch] [font-family:var(--font-display)] text-page font-medium leading-tight tracking-display text-ink sm:text-hero">
          {title}
        </h1>
        <p className="mt-6 text-control text-ink-2">
          Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
        </p>
      </header>

      <div className="mt-10 border-t border-line sm:mt-14">
        {sections.map((section) => (
          <section
            key={section.heading}
            className="grid gap-4 border-b border-line py-6 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-10 sm:py-6"
          >
            <h2 className="text-body font-medium leading-ui text-ink">
              {section.heading}
            </h2>
            <p className="max-w-[68ch] text-body leading-body text-ink-2">
              {section.body}
            </p>
          </section>
        ))}
      </div>
      {children}
    </article>
  );
}
