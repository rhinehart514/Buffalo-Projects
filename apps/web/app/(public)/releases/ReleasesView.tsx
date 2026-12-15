import { publicPage } from "./publicPage";
import styles from "./Releases.module.css";

import { ReadPage } from "@/components/patterns/ReadPage";
import { BUFFALO_PROJECTS_ORGANIZATION, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageUrl } from "@/lib/publicPages";
import {
  liveReleases,
  RELEASE_RUN,
  RELEASES_FEED_PATH,
  releaseItemAnchor,
  releasePrUrl,
  type Release,
  type ReleaseItem,
} from "@/releases/releases";

export const RELEASES_TITLE =
  "Buffalo, a better place to build with your agents";
export const RELEASES_DESCRIPTION =
  "A release a day from December 15 to January 1, each making Buffalo a better place for builders and their agents to work. Every one is listed once it is live.";

function longDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function ItemEntry({ release, item }: { release: Release; item: ReleaseItem }) {
  return (
    <li className={styles["item"]} id={releaseItemAnchor(release, item)}>
      <h3 className={styles["title"]}>{item.title}</h3>
      <p className={styles["says"]}>{item.says}</p>
      <p className={styles["agents"]}>
        <span className={styles["label"]}>For your agent</span> {item.agents}
      </p>
      <ul className={styles["links"]}>
        {item.links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
      </ul>
      {item.prs.length > 0 ? (
        <p className={styles["prs"]}>
          The code:{" "}
          {item.prs.map((pr, index) => (
            <span key={pr}>
              {index > 0 ? ", " : null}
              <a href={releasePrUrl(pr)}>#{pr}</a>
            </span>
          ))}
        </p>
      ) : null}
    </li>
  );
}

function DayEntry({ release }: { release: Release }) {
  return (
    <li className={styles["release"]} id={`day-${release.day}`}>
      <h2 className={styles["when"]}>
        <span className={styles["day"]}>Day {release.day}</span>{" "}
        <time dateTime={release.date}>{longDay(release.date)}</time>
      </h2>
      <ul className={styles["items"]}>
        {release.items.map((item) => (
          <ItemEntry key={item.id} release={release} item={item} />
        ))}
      </ul>
    </li>
  );
}

export function ReleasesView({ today }: { today: string }) {
  const releases = liveReleases(today);
  const latest = releases[0];
  const lede = latest
    ? `A release a day until January 1: today is Day ${latest.day} of ${RELEASE_RUN.days}. Each one is listed once it's live, free and with no account.`
    : `A release a day until January 1. Day 1 of ${RELEASE_RUN.days} is December 15.`;
  const url = publicPageUrl(publicPage.path);
  const items = releases.flatMap((release) =>
    release.items.map((item) => ({ release, item })),
  );
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#webpage`,
    url,
    name: RELEASES_TITLE,
    description: RELEASES_DESCRIPTION,
    inLanguage: "en-US",
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map(({ release, item }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `Day ${release.day}: ${item.title}`,
        url: `${url}#${releaseItemAnchor(release, item)}`,
      })),
    },
  };
  return (
    <ReadPage
      crumbs={[
        { label: "Buffalo Projects", href: "/" },
        { label: "Releases", href: publicPage.path },
      ]}
      title={RELEASES_TITLE}
      lede={lede}
      meta={
        <p>
          Follow along: <a href={`${RELEASES_FEED_PATH}.xml`}>RSS feed</a>.
          Agents read the same list at <code>buffalo://releases</code> on the
          public MCP.
        </p>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <ol className={styles["list"]}>
        {releases.map((release) => (
          <DayEntry key={release.day} release={release} />
        ))}
      </ol>
    </ReadPage>
  );
}
