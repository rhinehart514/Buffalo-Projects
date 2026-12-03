import type { ReactNode } from "react";

import {
  DetailHead,
  DetailPage,
  DetailSection,
} from "@/components/patterns/Detail";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";

type LegalSection = {
  heading: string;
  body: string;
};

function sectionId(heading: string) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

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
    <DetailPage
      trail={[{ label: "Buffalo Projects", href: "/" }, { label: title }]}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <article data-slot="public-legal-page">
        <DetailHead
          title={title}
          lede={
            <>
              Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
            </>
          }
        />
        {sections.map((section) => (
          <DetailSection
            key={section.heading}
            id={sectionId(section.heading)}
            title={section.heading}
          >
            <p className="mt-3 px-2 text-body leading-body text-ink-2">
              {section.body}
            </p>
          </DetailSection>
        ))}
        {children}
      </article>
    </DetailPage>
  );
}
