import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./PublicDetail.module.css";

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
  section: {
    id: string;
    title: string;
    /** How to read the facts. Shown after them: the facts come first. */
    lead: string;
    facts: readonly (readonly [string, ReactNode])[];
    /** Longer content that follows the facts, such as a posting's own text. */
    details?: ReactNode;
    notices: readonly ReactNode[];
  };
  /** The page's actions. Beside the title from 1024px, after it on a phone. */
  aside: ReactNode;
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
      <div className={styles["layout"]}>
        <header className={styles["head"]} data-has-media={Boolean(media.src)}>
          <div className={styles["copy"]}>
            <Link href={backHref} className={styles["back"]}>
              ← {backLabel}
            </Link>
            <p className={styles["eyebrow"]}>{eyebrow}</p>
            <h1
              className={styles["title"]}
              data-long-title={title.length > 52 || undefined}
            >
              {title}
            </h1>
            <p className={styles["subtitle"]}>{subtitle}</p>
            <p className={styles["summary"]}>{summary}</p>
          </div>
          {media.src ? (
            <div
              className={styles["media"]}
              data-contain={String(Boolean(media.contain))}
            >
              <img src={media.src} alt={media.alt ?? ""} />
            </div>
          ) : null}
        </header>
        <div className={styles["actions"]}>{aside}</div>
        <section className={styles["facts"]} aria-labelledby={section.id}>
          <h2 id={section.id}>{section.title}</h2>
          <dl>
            {section.facts.map(([label, value]) => (
              <div key={label} className={styles["fact"]}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className={styles["sectionLead"]}>{section.lead}</p>
          {section.notices.map((notice, index) => (
            <div key={index} className={styles["notice"]}>
              {notice}
            </div>
          ))}
        </section>
        {section.details ? (
          <div className={styles["details"]}>{section.details}</div>
        ) : null}
      </div>
    </main>
  );
}
