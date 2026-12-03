import type { ReactNode } from "react";

import { ReadPage } from "@/components/patterns/ReadPage";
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
    <ReadPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={title}
      meta={
        <p>
          Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
        </p>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <div className="border-t border-line">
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
    </ReadPage>
  );
}
