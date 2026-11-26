import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { BuildAreaJump, BuildSections, loadSection } from "./BuildSections";
import presentation from "./Presentation.module.css";
import { ShipLog } from "./ShipLog";
import styles from "./Shipped.module.css";

import {
  readBuildAreaParams,
  type BuildAreaSearchParams,
} from "@/building/buildAreaParams";
import { listPublicExhibits } from "@/exhibits/service";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { listPublicAsks } from "@/projectAsks/service";
import { listShips } from "@/shipped/repository";
import { shipWeek, type Ship } from "@/shipped/shipLog";
import { logger } from "@/utils/logger";
import { listPublicOutputs } from "@/weeklyProduction/service";

const TITLE = "Ship one thing a week and get feedback | Buffalo Projects";
const DESCRIPTION = `Ship one thing a week and get feedback on it. See what Buffalo is building and what it needs help with, and show yours on ${WEEKLY_COHORT_NIGHT.day} nights at ${WEEKLY_COHORT_NIGHT.place}.`;

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/shipped`,
    types: { "application/feed+json": "/feeds/asks.json" },
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/shipped`,
    siteName: "Buffalo Projects",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 }],
    type: "website",
    locale: "en_US",
  },
});

const WORD = "SHIPPED";

async function readShips(): Promise<Ship[]> {
  try {
    return await listShips();
  } catch (error) {
    logger.error("Failed to read the ship log for the page", error);
    return [];
  }
}

export default async function ShippedPage({
  searchParams,
}: {
  searchParams: Promise<BuildAreaSearchParams>;
}) {
  const { askQuery, askCursor, exhibitCursor, outputCursor } =
    readBuildAreaParams(await searchParams);

  const [ships, asks, exhibits, outputs] = await Promise.all([
    readShips(),
    loadSection("asks", () => listPublicAsks(askCursor, askQuery)),
    loadSection("exhibits", () => listPublicExhibits(exhibitCursor)),
    loadSection("outputs", () => listPublicOutputs(outputCursor)),
  ]);
  const build = { asks, askQuery, exhibits, outputs };

  return (
    <article className={cn(presentation["page"], styles["shipped"])}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            webPageJsonLd({
              url: `${SITE_URL}/shipped`,
              name: TITLE,
              description: DESCRIPTION,
            }),
          ),
        }}
      />
      <header className={styles["hero"]}>
        <div className={presentation["frame"]}>
          <p className={presentation["label"]}>
            Every week · {WEEKLY_COHORT_NIGHT.day}s at{" "}
            {WEEKLY_COHORT_NIGHT.place}
          </p>
          <h1 className={cn(presentation["board"], styles["word"])}>
            <span className="sr-only">Shipped</span>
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
            <p className={styles["rule"]}>
              Someone shipped something.
              <br />
              Tell them what you think.
            </p>
            <p className={styles["lead"]}>
              Every week, people here ship one thing. Feedback is how it gets
              better. Pick one, try it, and say one honest thing.
            </p>
          </div>
        </div>
      </header>

      <BuildAreaJump data={build} />

      <ShipLog initialShips={ships} currentWeek={shipWeek()} />

      <BuildSections data={build} />

      <footer className={styles["foot"]}>
        <div className={cn(presentation["frame"], styles["footRow"])}>
          <p className={styles["muted"]}>
            {WEEKLY_COHORT_NIGHT.day}s, {WEEKLY_COHORT_NIGHT.hours},{" "}
            {WEEKLY_COHORT_NIGHT.address}. Free.
          </p>
          <Link
            className={presentation["textLink"]}
            href={WEEKLY_COHORT_NIGHT.path}
          >
            About Tuesday nights <span aria-hidden="true">→</span>
          </Link>
        </div>
      </footer>
    </article>
  );
}
