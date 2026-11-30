import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./Asks.module.css";
import presentation from "./Presentation.module.css";

import {
  ASKS_PARAMS,
  ASKS_PATH,
  asksHref,
} from "@/components/public/asksIndex";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import {
  readAsksParams,
  type AsksSearchParams,
} from "@/projectAsks/indexParams";
import { listPublicAsks } from "@/projectAsks/service";
import { logger } from "@/utils/logger";

const TITLE = "Asks and offers from Buffalo Projects | Buffalo Projects";
const DESCRIPTION =
  "Open requests and offers from people making things in Buffalo and WNY. Help someone, or ask for help. A response goes privately to the owner.";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}${ASKS_PATH}`,
    types: { "application/feed+json": "/feeds/asks.json" },
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}${ASKS_PATH}`,
    siteName: "Buffalo Projects",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 }],
    type: "website",
    locale: "en_US",
  },
});

// Asks come from Projects, and /builders is where a builder starts one.
const BUILDERS = "/builders";

type AskPage = Awaited<ReturnType<typeof listPublicAsks>>;

async function readAsks(
  cursor: string | null,
  query: string,
): Promise<AskPage | null> {
  try {
    return await listPublicAsks(cursor, query);
  } catch (error) {
    logger.error("Failed to read asks for the index", error);
    return null;
  }
}

/** An empty or failed list still says how to get on it. */
function Empty({
  children,
  action,
}: {
  children: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className={styles["empty"]}>
      <p>{children}</p>
      {action ? (
        <Link className={styles["action"]} href={action.href}>
          {action.label} <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </div>
  );
}

export default async function AsksPage({
  searchParams,
}: {
  searchParams: Promise<AsksSearchParams>;
}) {
  const { query, cursor } = readAsksParams(await searchParams);
  // Asks live on public Project pages, so none can show while those are closed.
  const open = publicProfilesOpen();
  const asks = open ? await readAsks(cursor, query) : null;

  return (
    <article className={presentation["page"]}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            webPageJsonLd({
              url: `${SITE_URL}${ASKS_PATH}`,
              name: TITLE,
              description: DESCRIPTION,
            }),
          ),
        }}
      />
      <header className={styles["hero"]}>
        <div className={presentation["frame"]}>
          <p className={presentation["label"]}>Asks and offers</p>
          <h1 className={styles["rule"]}>Help someone, or ask for help.</h1>
          <p className={styles["lead"]}>
            Requests and offers from people working on Projects. A response goes
            privately to the owner. No account is needed to look.
          </p>
        </div>
      </header>

      <section className={styles["section"]} aria-label="Open asks and offers">
        <div className={presentation["frame"]}>
          {open ? (
            <form className={styles["search"]} action={ASKS_PATH} role="search">
              <label htmlFor="ask-query" className={presentation["label"]}>
                Search asks and offers
              </label>
              <div className={styles["searchRow"]}>
                <Input
                  id="ask-query"
                  name={ASKS_PARAMS.query}
                  defaultValue={query}
                  maxLength={120}
                  placeholder="design feedback, a tester, a ride to the space…"
                />
                <Button type="submit" variant="outline">
                  Search
                </Button>
              </div>
            </form>
          ) : null}
          {!open ? (
            <Empty action={{ href: BUILDERS, label: "See how to get in" }}>
              Asks show up here once builder pages are public. Builders are
              being let in a few at a time.
            </Empty>
          ) : !asks ? (
            <Empty>
              Asks didn’t load just now. Reload the page to try again.
            </Empty>
          ) : asks.asks.length === 0 ? (
            query ? (
              <Empty action={{ href: ASKS_PATH, label: "Show all asks" }}>
                Nothing open matches “{query}”.
              </Empty>
            ) : (
              <Empty action={{ href: BUILDERS, label: "Start from your work" }}>
                No open asks right now. Stuck on something, or have time to
                give? An ask comes from one of your Projects and shows up here.
              </Empty>
            )
          ) : (
            <ol className={styles["items"]}>
              {asks.asks.map((ask) => (
                <li key={ask.id} className={styles["item"]}>
                  <p className={styles["meta"]}>
                    {ask.kind === "need" ? "Needs help" : "Offering help"} ·
                    open until {ask.expiresOn}
                  </p>
                  <h2 className={styles["itemTitle"]}>
                    <Link href={`/asks/${ask.id}`}>{ask.title}</Link>
                  </h2>
                  <p className={styles["text"]}>{ask.text}</p>
                  <Link
                    className={styles["action"]}
                    href={`/asks/${ask.id}#respond`}
                  >
                    Respond privately <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          <p className={styles["more"]}>
            {asks?.nextCursor ? (
              <Link href={asksHref({ query, cursor: asks.nextCursor })}>
                More asks
              </Link>
            ) : null}
            {asks && asks.asks.length > 0 ? (
              <Link href={BUILDERS}>Ask from your own Project</Link>
            ) : null}
            <a href="/feeds/asks.json">JSON feed for partners</a>
          </p>
        </div>
      </section>
    </article>
  );
}
