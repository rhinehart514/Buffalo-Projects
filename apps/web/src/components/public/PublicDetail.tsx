import * as React from "react";
import type { ReactNode } from "react";

import { HowWeKnow } from "./HowWeKnow";
import styles from "./PublicDetail.module.css";

import { DetailPage, DetailSection } from "@/components/patterns/Detail";
import type { PageFigure } from "@/components/patterns/PageHead";
import { ResolvingImage } from "@/components/ui/ResolvingImage";
import { serializeJsonLd } from "@/lib/jsonLd";

interface PublicDetailProps {
  kind?: "job" | "event";
  structuredData: readonly unknown[];
  /** The list this record belongs to: the first step of the trail. */
  backHref: string;
  backLabel: string;
  /** A word above the title when the record's state needs saying
   * ("Listing paused"); none when the title and trail already say it. */
  eyebrow?: string;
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
  /** The record's place across the top, in colour (`PlaceBand`); the
   * record's own logo then stands on it instead of beside the eyebrow. */
  cover?: ReactNode;
  /** Up to three facts as figures beside the title. */
  figures?: readonly PageFigure[];
  /** Sections after the facts, such as what the posting says. */
  after?: ReactNode;
  section: {
    id: string;
    title: string;
    /** Where the facts come from; empty when the host wrote the page. */
    lead: string;
    facts: readonly (readonly [string, ReactNode])[];
    /** Longer content that follows the facts, such as a posting's own text. */
    details?: ReactNode;
    /**
     * Where each fact came from and what a model decided, one click away
     * under "How we know": closed by default, findable by the browser's find.
     */
    provenance?: ReactNode;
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
  default: "none",
} as const;

/**
 * A role or event slides in from the right when opened from a list. Browser
 * back/forward and refreshes carry no type, so they keep the root crossfade
 * only.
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
 * One role or one event on the Detail layout: the trail back to its list,
 * the title and what it is, the facts and the posting's own text in the
 * reading column, and the actions down the side.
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
  cover = null,
  figures,
  after = null,
  section,
  aside,
}: PublicDetailProps) {
  const picture =
    media.src && !cover ? (
      <figure className={styles["figure"]} data-kind={kind}>
        <div
          className={styles["media"]}
          data-contain={String(Boolean(media.contain))}
        >
          <ResolvingImage
            src={media.src}
            alt={media.alt ?? ""}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        {media.credit ? (
          <figcaption className={styles["credit"]}>{media.credit}</figcaption>
        ) : null}
      </figure>
    ) : null;
  return (
    <DetailTransition>
      <DetailPage
        trail={[{ label: backLabel, href: backHref }, { label: title }]}
        cover={cover}
        side={aside}
        sideFirst
        head={{
          title,
          eyebrow:
            (kind === "job" && picture) || eyebrow ? (
              <div className={styles["top"]}>
                {kind === "job" ? picture : null}
                {eyebrow ? <p>{eyebrow}</p> : null}
              </div>
            ) : null,
          lede: subtitle,
          figures: figures,
          more: <p className={styles["summary"]}>{summary}</p>,
        }}
      >
        {structuredData.map((value, index) => (
          <script
            key={index}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(value) }}
          />
        ))}

        {kind === "event" ? picture : null}
        <DetailSection id={section.id} title={section.title}>
          {section.lead ? (
            <p className={styles["sectionLead"]}>{section.lead}</p>
          ) : null}
          <dl className={styles["facts"]}>
            {section.facts.map(([label, value]) => (
              <div key={label} className={styles["fact"]}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {section.provenance ? (
            <HowWeKnow>{section.provenance}</HowWeKnow>
          ) : null}
          {section.notices.map((notice, index) => (
            <div key={index} className={styles["notice"]}>
              {notice}
            </div>
          ))}
          {section.details}
        </DetailSection>
        {after}
      </DetailPage>
    </DetailTransition>
  );
}
