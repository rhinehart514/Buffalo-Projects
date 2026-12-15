import { publicPage } from "./publicPage";
import styles from "./Releases.module.css";

import { ReadPage } from "@/components/patterns/ReadPage";
import { ButtonLink } from "@/components/ui/Button";
import { BUFFALO_PROJECTS_ORGANIZATION, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageUrl } from "@/lib/publicPages";
import {
  liveReleases,
  RELEASE_RUN,
  RELEASES_FEED_PATH,
  releaseItemAnchor,
  type Release,
  type ReleaseItem,
} from "@/releases/releases";

export const RELEASES_TITLE = "Releases";
export const RELEASES_DESCRIPTION =
  "Something new for Buffalo builders and their agents every day from December 15 to January 1, listed once it is live.";

function longDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function ItemEntry({ release, item }: { release: Release; item: ReleaseItem }) {
  const [action] = item.links;
  return (
    <li className={styles["item"]} id={releaseItemAnchor(release, item)}>
      <div className={styles["text"]}>
        <h3 className={styles["title"]}>{item.title}</h3>
        <p className={styles["says"]}>{item.says}</p>
        <p className={styles["agents"]}>Your agent: {item.agents}</p>
      </div>
      {action ? (
        <ButtonLink
          variant="secondary"
          size="sm"
          href={action.href}
          className={styles["action"]}
        >
          {action.label}
        </ButtonLink>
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
    ? `Something new every day until January 1. Day ${latest.day} of ${RELEASE_RUN.days}.`
    : `Something new every day until January 1. Day 1 of ${RELEASE_RUN.days} is December 15.`;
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
          <a href={`${RELEASES_FEED_PATH}.xml`}>RSS</a> ·{" "}
          <code>buffalo://releases</code>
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
