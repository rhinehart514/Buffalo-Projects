import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./PublicDetail.module.css";

import { Inset } from "@/components/composition/SystemComposition";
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
  media: { src?: string; alt?: string; monogram: string; contain?: boolean };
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
    <main className={styles["page"]} data-kind={kind}>
      {structuredData.map((value, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(value) }}
        />
      ))}
      <div className={styles["wrap"]}>
        <Link href={backHref} className={styles["back"]}>
          ← {backLabel}
        </Link>
        <div className={styles["hero"]} data-has-media={Boolean(media.src)}>
          <Inset as="header" className={`${styles["card"]} ${styles["copy"]}`}>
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
            <div
              className={`${styles["card"]} ${styles["media"]}`}
              data-contain={String(Boolean(media.contain))}
            >
              <img src={media.src} alt={media.alt ?? ""} />
            </div>
          ) : null}
        </div>
        <div className={styles["body"]} data-first={first ? "" : undefined}>
          <div className={styles["main"]}>
            {first}
            <section
              className={`${styles["card"]} ${styles["section"]}`}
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
  );
}
