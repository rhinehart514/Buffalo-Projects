import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import styles from "./Asks.module.css";
import presentation from "./Presentation.module.css";

import {
  ASKS_PARAMS,
  ASKS_PATH,
  asksHref,
} from "@/components/public/asksIndex";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { cn } from "@/lib/utils";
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

const WORD = "ASKS";
const YOUR_PROJECTS = "/app";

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
  const asks = await readAsks(cursor, query);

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
          <h1 className={cn(presentation["board"], styles["word"])}>
            <span className="sr-only">Asks</span>
            <span className={presentation["flaps"]} aria-hidden="true">
              {[...WORD].map((char, index) => (
                <span
                  key={`${char}-${index}`}
                  className={presentation["flap"]}
                  style={{ "--flap": index } as CSSProperties}
                >
                  <span className={presentation["char"]}>{char}</span>
                </span>
              ))}
            </span>
          </h1>
          <div className={styles["standard"]}>
            <p className={styles["rule"]}>Help someone, or ask for help.</p>
            <p className={styles["lead"]}>
              Requests and offers from people working on Projects. A response
              goes privately to the owner. No account is needed to look.
            </p>
          </div>
        </div>
      </header>

      <section className={styles["section"]} aria-label="Open asks and offers">
        <div className={presentation["frame"]}>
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
          {!asks ? (
            <Empty>
              Asks didn’t load just now. Reload the page to try again.
            </Empty>
          ) : asks.asks.length === 0 ? (
            query ? (
              <Empty action={{ href: ASKS_PATH, label: "Show all asks" }}>
                Nothing open matches “{query}”.
              </Empty>
            ) : (
              <Empty action={{ href: YOUR_PROJECTS, label: "Publish an ask" }}>
                No open asks right now. Stuck on something, or have time to
                give? Publish an ask from your Project and it shows up here.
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
              <Link href={YOUR_PROJECTS}>Publish an ask from your Project</Link>
            ) : null}
            <a href="/feeds/asks.json">JSON feed for partners</a>
          </p>
        </div>
      </section>
    </article>
  );
}
