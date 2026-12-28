import type { ReactNode } from "react";

import { DetailPage, DetailSection } from "@/components/patterns/Detail";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { publicPageUrl } from "@/lib/publicPages";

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
    url: publicPageUrl(path),
    name: title,
    description,
    dateModified: updatedAt,
  });
  return (
    <DetailPage
      trail={[{ label: "Buffalo Projects", href: "/" }, { label: title }]}
      head={{
        title: title,
        lede: (
          <>
            Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
          </>
        ),
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <article data-slot="public-legal-page">
        {sections.map((section) => (
          <DetailSection
            key={section.heading}
            id={sectionId(section.heading)}
            title={section.heading}
          >
            <p className="mt-3 px-2 text-read text-ink-2">{section.body}</p>
          </DetailSection>
        ))}
        {children}
      </article>
    </DetailPage>
  );
}
