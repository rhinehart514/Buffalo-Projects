import type { ReactNode } from "react";

import own from "./EventRecord.module.css";

import {
  DetailHead,
  DetailPage,
  DetailSection,
} from "@/components/patterns/Detail";
import type { PageFigure } from "@/components/patterns/PageHead";
import { DetailTransition } from "@/components/public/PublicDetail";
import styles from "@/components/public/PublicDetail.module.css";
import { Mark } from "@/components/ui/Mark";
import { serializeJsonLd } from "@/lib/jsonLd";
import { organizationMark } from "@/organizations/marks";
import type { PlacePhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";

/**
 * One event on the Detail layout, as the record's seven parts: its venue's
 * photo in colour across the top with the host's logo on it, the name with
 * its date, start and stated cost beside it, the facts, what the source said
 * in its own words, and the one action to the organizer down the side.
 */
export function EventRecord({
  structuredData,
  eyebrow,
  title,
  subtitle,
  summary,
  host,
  photo,
  picture = null,
  figures = [],
  first = null,
  aside,
  children,
}: {
  structuredData: readonly unknown[];
  eyebrow: string;
  title: string;
  subtitle: string;
  summary: ReactNode;
  /** Who hosts it: the logo on the cover, by the name it goes by. */
  host: string;
  /** The venue's photo; none when the event shows the host's own picture. */
  photo: PlacePhoto | null;
  /** The host's own picture, under the head, when the event has one. */
  picture?: ReactNode;
  figures?: readonly PageFigure[];
  first?: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}) {
  const logo = organizationMark(host);
  return (
    <DetailTransition>
      <DetailPage
        trail={[{ label: "Events", href: "/events" }, { label: title }]}
        cover={
          photo ? (
            <PlaceBand
              photo={photo}
              tone="color"
              size="cover"
              mark={logo ? <Mark name={host} src={logo.src} size="lg" /> : null}
            />
          ) : null
        }
        side={aside}
        sideFirst
      >
        {structuredData.map((value, index) => (
          <script
            key={index}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(value) }}
          />
        ))}
        <div className={styles["top"]}>
          <p className={styles["eyebrow"]}>{eyebrow}</p>
        </div>
        <DetailHead title={title} lede={subtitle} figures={figures}>
          <p className={styles["summary"]}>{summary}</p>
        </DetailHead>
        {picture}
        {first}
        {children}
      </DetailPage>
    </DetailTransition>
  );
}

/** The record's facts as one table, with where they came from above them. */
export function EventFacts({
  title,
  lead,
  facts,
  notices = [],
}: {
  title: string;
  lead?: string;
  facts: readonly (readonly [string, ReactNode])[];
  notices?: readonly ReactNode[];
}) {
  return (
    <DetailSection id="event-details" title={title}>
      {lead ? <p className={styles["sectionLead"]}>{lead}</p> : null}
      <dl className={styles["facts"]}>
        {facts.map(([label, value]) => (
          <div key={label} className={styles["fact"]}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {notices.map((notice, index) => (
        <div key={index} className={styles["notice"]}>
          {notice}
        </div>
      ))}
    </DetailSection>
  );
}

/**
 * What the host's own listing said, word for word: each field it stated in
 * quotes, the cost only as stated, and its description as written.
 */
export function SourceSays({
  title,
  quotes,
  cost,
  description,
  credit,
}: {
  title: string;
  /** Label and the source's exact words; empty words are left out. */
  quotes: readonly (readonly [string, string | null | undefined])[];
  /** The cost in plain words, or what the source left unsaid. */
  cost: string | null;
  description: string | null;
  /** Where the words come from, under them. */
  credit: ReactNode;
}) {
  const said = quotes.filter((entry): entry is readonly [string, string] =>
    Boolean(entry[1]?.trim()),
  );
  return (
    <DetailSection id="source-says" title={title}>
      <dl className={styles["facts"]}>
        {said.map(([label, words]) => (
          <div key={label} className={styles["fact"]}>
            <dt>{label}</dt>
            <dd className={own["said"]}>“{words.trim()}”</dd>
          </div>
        ))}
        {cost ? (
          <div className={styles["fact"]}>
            <dt>Cost</dt>
            <dd>{cost}</dd>
          </div>
        ) : null}
      </dl>
      {description ? (
        <blockquote className={own["quote"]}>
          <p>{description}</p>
        </blockquote>
      ) : null}
      {credit ? <p className={own["credit"]}>{credit}</p> : null}
    </DetailSection>
  );
}
