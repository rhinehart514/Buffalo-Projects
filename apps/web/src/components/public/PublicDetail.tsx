import Link from "next/link";
import * as React from "react";
import type { ReactNode } from "react";

import styles from "./PublicDetail.module.css";

import { Inset } from "@/components/composition/SystemComposition";
import { serializeJsonLd } from "@/lib/jsonLd";
import { cn } from "@/lib/utils";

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
 * One role or one event. The title and the actions share the first screen,
 * the facts follow the title, and a wide window sets the posting's own text
 * beside the facts instead of under them.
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
      <main className={styles["page"]} data-kind={kind}>
        {structuredData.map((value, index) => (
          <script
            key={index}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(value) }}
          />
        ))}
        <div className={styles["wrap"]}>
          <Link
            href={backHref}
            className={styles["back"]}
            transitionTypes={["nav-back"]}
          >
            ← {backLabel}
          </Link>
          <div className={styles["hero"]} data-has-media={Boolean(media.src)}>
            <Inset as="header" className={cn(styles["card"], styles["copy"])}>
              <p className={styles["eyebrow"]}>{eyebrow}</p>
              <h1
                className={styles["title"]}
                data-long-title={title.length > 52 || undefined}
              >
                {title}
              </h1>
              <p className={styles["subtitle"]}>{subtitle}</p>
              <p className={styles["summary"]}>{summary}</p>
            </Inset>
            {media.src ? (
              <figure className={styles["figure"]}>
                <div
                  className={cn(styles["card"], styles["media"])}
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
          </div>
          <div className={styles["body"]} data-first={first ? "" : undefined}>
            <div className={styles["main"]}>
              {first}
              <section
                className={cn(styles["card"], styles["section"])}
                aria-labelledby={section.id}
              >
                <h2 id={section.id}>{section.title}</h2>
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
                {section.notices.map((notice, index) => (
                  <div key={index} className={styles["notice"]}>
                    {notice}
                  </div>
                ))}
                {section.details}
              </section>
            </div>
            {aside}
          </div>
        </div>
      </main>
    </DetailTransition>
  );
}
