import * as React from "react";
import type { ReactNode } from "react";

import styles from "./PublicDetail.module.css";

import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
} from "@/components/patterns/Detail";
import { serializeJsonLd } from "@/lib/jsonLd";

interface PublicDetailProps {
  kind?: "job" | "event";
  structuredData: readonly unknown[];
  backHref: string;
  backLabel: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  summary: ReactNode;
  media: {
    src?: string;
    alt?: string;
    monogram: string;
    contain?: boolean;
    /** Where the picture came from, under it. */
    credit?: ReactNode;
  };
  /** What the page is for, ahead of its facts: a native event's lineup. */
  first?: ReactNode;
  section: {
    id: string;
    title: string;
    /** Where the facts come from; empty when the host wrote the page. */
    lead: string;
    facts: readonly (readonly [string, ReactNode])[];
    /** Longer content that follows the facts, such as a posting's own text. */
    details?: ReactNode;
    notices: readonly ReactNode[];
  };
  aside: ReactNode;
}

// Next renders with its bundled React canary, which has ViewTransition. The
// stable react package that unit tests render with does not, so there the
// page renders without the transition boundary.
const ViewTransition: typeof React.ViewTransition | undefined =
  React.ViewTransition;

const DIRECTIONAL = {
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  default: "none",
} as const;

/**
 * A role or event slides in from the right when opened from a list and back
 * out to the right on its own back link. Browser back/forward and refreshes
 * carry no type, so they keep the root crossfade only.
 */
export function DetailTransition({ children }: { children: ReactNode }) {
  if (!ViewTransition) {
    return children;
  }
  return (
    <ViewTransition enter={DIRECTIONAL} exit={DIRECTIONAL} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * One role or one event, on the Detail layout: the way back in the bar, the
 * title and its summary, the picture, then the posting's own text; the facts
 * and the actions down the side.
 */
export function PublicDetail({
  kind = "job",
  structuredData,
  backHref,
  backLabel,
  eyebrow,
  title,
  subtitle,
  summary,
  media,
  first,
  section,
  aside,
}: PublicDetailProps) {
  return (
    <DetailTransition>
      <div className={styles["page"]} data-kind={kind}>
        {structuredData.map((value, index) => (
          <script
            key={index}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(value) }}
          />
        ))}
        <DetailPage
          trail={[{ label: backLabel, href: backHref }, { label: title }]}
          side={
            <>
              <DetailProperties title={section.title}>
                {section.facts.map(([label, value]) => (
                  <DetailProperty key={label} label={label}>
                    {value}
                  </DetailProperty>
                ))}
              </DetailProperties>
              {aside}
            </>
          }
        >
          <p className={styles["eyebrow"]}>
            {eyebrow} · {subtitle}
          </p>
          <DetailHead title={title} lede={summary} />
          {media.src ? (
            <figure className={styles["figure"]}>
              <div
                className={styles["media"]}
                data-contain={String(Boolean(media.contain))}
              >
                <img
                  src={media.src}
                  alt={media.alt ?? ""}
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              {media.credit ? (
                <figcaption className={styles["credit"]}>
                  {media.credit}
                </figcaption>
              ) : null}
            </figure>
          ) : null}
          {first}
          <section className={styles["section"]} id={section.id}>
            {section.lead ? (
              <p className={styles["sectionLead"]}>{section.lead}</p>
            ) : null}
            {section.notices.map((notice, index) => (
              <div key={index} className={styles["notice"]}>
                {notice}
              </div>
            ))}
            {section.details}
          </section>
        </DetailPage>
      </div>
    </DetailTransition>
  );
}
