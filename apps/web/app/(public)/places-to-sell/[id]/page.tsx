import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AskThem, PlaceStatus } from "../PlaceParts";
import styles from "../Places.module.css";

import {
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
} from "@/components/patterns/Detail";
import { RecordActions } from "@/components/patterns/RecordActions";
import { ButtonLink } from "@/components/ui/Button";
import { displayHost } from "@/lib/displayHost";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { SaveButton } from "@/saved/SaveButton";
import {
  getSellingPlace,
  listSellingPlaces,
  SELLING_PATH,
  sellingPlacePath,
} from "@/selling/catalog";
import {
  SELLING_FACT_LABELS,
  SELLING_KIND_LABELS,
  type SellingSource,
} from "@/selling/contracts";
import {
  aboutLine,
  applyLabel,
  makesLine,
  sourceLine,
  statusDate,
  statusLine,
} from "@/selling/display";

export const revalidate = 3600;

export function generateStaticParams() {
  return listSellingPlaces().map((place) => ({ id: place.id }));
}

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const place = getSellingPlace((await params).id);
  if (!place) {
    return { title: "Place not found | Buffalo Projects" };
  }
  return publicPageMetadata({
    title: { absolute: `${place.name}: selling there | Buffalo Projects` },
    description: `${place.summary} ${statusLine(place)}`,
    path: sellingPlacePath(place.id),
  });
}

/** The words themselves, then where they came from. */
function Quoted({ source }: { source: SellingSource }) {
  return (
    <>
      <blockquote cite={source.kind === "page" ? source.url : undefined}>
        &ldquo;{source.kind === "page" ? source.quote : source.words}&rdquo;
      </blockquote>
      <p className={styles["sourceLine"]}>
        {source.kind === "page" ? (
          <a href={source.url} target="_blank" rel="noreferrer">
            {sourceLine(source)}
          </a>
        ) : (
          sourceLine(source)
        )}
      </p>
    </>
  );
}

export default async function PlaceToSellPage({ params }: { params: Params }) {
  const place = getSellingPlace((await params).id);
  if (!place) {
    notFound();
  }
  const pageUrl = publicPageUrl(sellingPlacePath(place.id));
  const sources = [
    ...(place.answer ? [place.answer.source] : []),
    ...place.facts.map((fact) => fact.source),
  ].flatMap((source) => (source.kind === "page" ? [source.url] : []));
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#page`,
        url: pageUrl,
        name: place.name,
        description: place.summary,
        dateModified: place.checkedAt,
        isBasedOn: [...new Set(sources)],
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        about: { "@type": "Organization", name: place.name },
      },
      breadcrumbList([
        { name: "Places to sell", url: publicPageUrl(SELLING_PATH) },
        { name: place.name, url: pageUrl },
      ]),
    ],
  };
  return (
    <div className="bp-system">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <DetailPage
        trail={[
          { label: "Places to sell", href: SELLING_PATH },
          { label: place.name },
        ]}
        sideFirst
        side={
          <>
            <RecordActions
              primary={
                place.applyUrl ? (
                  <ButtonLink
                    href={place.applyUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {applyLabel(place)}
                  </ButtonLink>
                ) : null
              }
              note={
                place.applyUrl
                  ? `Opens ${displayHost(place.applyUrl)}`
                  : undefined
              }
              // One not taking makers isn't listed as open, so none to follow.
              save={
                place.status === "not-now" ? null : (
                  <SaveButton
                    opening={`place:${place.id}`}
                    title={place.name}
                  />
                )
              }
            />
            <DetailProperties>
              {place.contacts.length ? (
                <DetailProperty label="Ask them">
                  <AskThem contacts={place.contacts} />
                </DetailProperty>
              ) : null}
              <DetailProperty label="Kind">
                {SELLING_KIND_LABELS[place.kind]}
              </DetailProperty>
              <DetailProperty label="Where">
                {place.towns.join(", ")}
              </DetailProperty>
              <DetailProperty label="Takes">
                {makesLine(place.makes) ?? (
                  <span className={styles["unstated"]}>Not stated</span>
                )}
              </DetailProperty>
            </DetailProperties>
          </>
        }
        head={{
          title: place.name,
          lede: place.summary,
          more: (
            <p className={styles["standing"]}>
              <PlaceStatus status={place.status} date={statusDate(place)} />.{" "}
              {statusLine(place)}
            </p>
          ),
        }}
      >
        {place.answer ? (
          <DetailSection id="answer" title="On new makers, in their words">
            <ul className={styles["statements"]}>
              <li>
                <Quoted source={place.answer.source} />
              </li>
            </ul>
          </DetailSection>
        ) : null}
        {place.facts.length ? (
          <DetailSection id="facts" title="What they say">
            <ul className={styles["statements"]}>
              {place.facts.map((fact) => (
                <li key={`${fact.field}-${fact.text}`}>
                  <p>
                    {SELLING_FACT_LABELS[fact.field]}: {fact.text}
                  </p>
                  <Quoted source={fact.source} />
                </li>
              ))}
            </ul>
          </DetailSection>
        ) : null}
        {place.earlier.length ? (
          <DetailSection id="earlier" title="What they said before">
            <ul className={styles["statements"]}>
              {place.earlier.map((said) => (
                <li key={said.text}>
                  <p>
                    {aboutLine(said)}: {said.text}
                  </p>
                  <Quoted source={said.source} />
                </li>
              ))}
            </ul>
          </DetailSection>
        ) : null}
        <DetailSection id="source" title="Where this comes from">
          <p>
            Every quote above is the place&rsquo;s own words. {place.name}{" "}
            decides who gets in and can change its terms, so check with them
            before you count on it.
          </p>
        </DetailSection>
      </DetailPage>
    </div>
  );
}
