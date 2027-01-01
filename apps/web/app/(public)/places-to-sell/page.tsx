import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { peekPlace } from "./peekPlace";
import { placeItem } from "./placeItems";
import styles from "./Places.module.css";
import { PlacesIndex, type PlacesIndexItem } from "./PlacesIndex";

import { openKernel } from "@/capabilities/all";
import { Link } from "@/components/common/Link";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { IndexPage } from "@/components/patterns/IndexPage";
import { SectionHead } from "@/components/patterns/PageHead";
import { BUFFALO_PROJECTS_ORGANIZATION, breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { findPlacesToSell } from "@/selling/capability";
import {
  listSellingPlaces,
  SELLING_PATH,
  sellingCheckedAt,
  sellingPlacePath,
  sellingTowns,
} from "@/selling/catalog";
import { TOLD_COUNTS_DAYS } from "@/selling/contracts";
import { todayIso } from "@/time/buffaloDate";

const TITLE = "Places to sell";
/** The search title says it the way makers ask: where to sell crafts and food. */
const SEARCH_TITLE = "Where to Sell Crafts, Food and Art in Buffalo & WNY";
const DESCRIPTION =
  "Markets, shops, shared kitchens and studios around Buffalo and Western New York: which take new makers, what a booth or a shelf costs, how to apply and by when. Quoted from each place's own page, free.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: `${SEARCH_TITLE} | Buffalo Projects` },
  description: DESCRIPTION,
  path: SELLING_PATH,
});

/** Windows open and close by the day, so the list is rebuilt each hour. */
export const revalidate = 3600;

/** The answer every other caller gets, as the rows of this page. */
async function placeItems(): Promise<PlacesIndexItem[]> {
  const { output } = await openKernel().call(findPlacesToSell, { limit: 50 });
  if (output.total > output.places.length) {
    throw new Error("The page shows every place, and one answer holds 50.");
  }
  return output.places.map(placeItem);
}

export default async function PlacesToSellPage() {
  const places = listSellingPlaces(todayIso());
  const items = await placeItems();
  const checkedAt = sellingCheckedAt(places);
  const pageUrl = publicPageUrl(SELLING_PATH);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#page`,
        url: pageUrl,
        name: TITLE,
        description: DESCRIPTION,
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        dateModified: checkedAt ?? undefined,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: places.length,
          itemListElement: places.map((place, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: publicPageUrl(sellingPlacePath(place.id)),
            name: place.name,
          })),
        },
      },
      breadcrumbList([
        { name: "Buffalo Projects", url: publicPageUrl("/") },
        { name: TITLE, url: pageUrl },
      ]),
    ],
  };

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={TITLE}
      summary="Markets, shops, shared kitchens and studios around Buffalo: who takes new makers, what it costs, how to apply and by when."
      stamp={{ from: "each place’s own page", checkedAt, ask: true }}
      structuredData={structuredData}
      more={
        <section className={styles["how"]} aria-labelledby="places-how">
          <SectionHead id="places-how" title="How this list works" />
          <p>
            We read each place&rsquo;s own page and keep only what it says: what
            it takes, what it costs, how to apply and by when. When its page
            doesn&rsquo;t say whether it&rsquo;s taking new makers, we say{" "}
            <em>Ask them</em> and give the phone or address it publishes.
            What&rsquo;s written about a past season never counts as
            today&rsquo;s answer. If a place tells us something itself, we show
            the day it did, and stop counting it after {TOLD_COUNTS_DAYS} days.
          </p>
          <p>
            Each place decides who gets in. Your agent can search this list too,
            through the{" "}
            <Link href="/developers">Buffalo Projects MCP server</Link>, with no
            account. Run a place that belongs here, or see a line that&rsquo;s
            wrong? <Link href="/about#contact">Tell us</Link>.
          </p>
        </section>
      }
    >
      <NuqsAdapter>
        <MotionProvider>
          <PlacesIndex
            items={items}
            towns={sellingTowns(places)}
            peek={peekPlace}
          />
        </MotionProvider>
      </NuqsAdapter>
    </IndexPage>
  );
}
