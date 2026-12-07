import type { Metadata } from "next";
import Image from "next/image";
import type { CSSProperties } from "react";

import { Board } from "../Board";
import o13 from "../October13.module.css";
import { October13Motion } from "../October13Motion";

import { ESSAY, MOMENTS, NUMERALS, isBeat, readingMinutes } from "./essay";
import styles from "./Essay.module.css";

import { Link } from "@/components/common/Link";
import { ButtonLink } from "@/components/ui/Button";
import {
  WEEKLY_COHORT_NIGHT,
  WEEKLY_MEETING_TIME,
  upcomingTuesdays,
} from "@/incubator/weeklyNight";
import { BUFFALO_PROJECTS_ORGANIZATION, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { todayIso } from "@/time/buffaloDate";

const SITE_URL = PUBLIC_SITE_URL;
const TITLE = `${ESSAY.title} | Buffalo Projects`;

export const revalidate = 3600;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: ESSAY.dek,
  authors: [{ name: ESSAY.author }],
  path: ESSAY.path,
  openGraph: {
    title: ESSAY.title,
    description: ESSAY.dek,
    url: `${SITE_URL}${ESSAY.path}`,
    siteName: "Buffalo Projects",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 }],
    type: "article",
    authors: [ESSAY.author],
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: ESSAY.title,
    description: ESSAY.dek,
    images: [`${SITE_URL}/og-image.png`],
  },
});

export default function EssayPage() {
  const next = upcomingTuesdays(todayIso(), 1).find(({ holiday }) => !holiday);
  const lastIndex = ESSAY.paragraphs.length - 1;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: ESSAY.title,
    description: ESSAY.dek,
    url: `${SITE_URL}${ESSAY.path}`,
    mainEntityOfPage: `${SITE_URL}${ESSAY.path}`,
    inLanguage: "en-US",
    author: { "@type": "Person", name: ESSAY.author },
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
  };

  return (
    <article id="essay" className={cn(o13["page"], styles["essay"])}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <October13Motion rootId="essay" lerp={0.07} />
      <div className={styles["progress"]} aria-hidden="true" />

      <header className={styles["hero"]}>
        <div className={styles["column"]}>
          <p className={o13["label"]}>Essay</p>
          <h1 className={styles["title"]}>{ESSAY.title}</h1>
          <p className={styles["dek"]}>{ESSAY.dek}</p>
          <div className={styles["byline"]}>
            <span>
              {ESSAY.author}
              <span className={styles["meta"]}>
                {" "}
                · {readingMinutes} min read
              </span>
            </span>
            <a className={styles["skip"]} href="#join">
              Skip to the invitation <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </header>

      <div className={styles["body"]}>
        <div className={styles["column"]}>
          {ESSAY.paragraphs.map((paragraph, index) => (
            <Paragraph
              key={paragraph}
              text={paragraph}
              first={index === 0}
              closing={index === lastIndex}
            />
          ))}
        </div>
      </div>

      <section
        id="join"
        className={styles["invite"]}
        aria-labelledby="invite-heading"
      >
        <div className={o13["frame"]} data-moment>
          <div className={styles["inviteBoard"]}>
            {next && <Board date={next.date} />}
          </div>
          <div className={styles["inviteRow"]}>
            <h2 id="invite-heading" className={styles["inviteTitle"]}>
              Come build something.
            </h2>
            <div className={styles["inviteAside"]}>
              <p className={styles["inviteLead"]}>
                {WEEKLY_MEETING_TIME} at {WEEKLY_COHORT_NIGHT.place}. Free. Come
                any week and start wherever you are.
              </p>
              <div className={styles["actions"]}>
                <ButtonLink
                  size="lg"
                  render={<Link href={WEEKLY_COHORT_NIGHT.joinPath} />}
                >
                  Join the cohort <span aria-hidden="true">→</span>
                </ButtonLink>
                <ButtonLink
                  size="lg"
                  variant="outline"
                  render={<Link href={WEEKLY_COHORT_NIGHT.path} />}
                >
                  See every Tuesday
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}

const vars = (values: Record<string, number>) => values as CSSProperties;

/** Sentences of a paragraph, each kept whole with its closing period. */
const sentences = (text: string) =>
  text.match(/[^.]+\./g)?.map((sentence) => sentence.trim()) ?? [text];

/** One sentence per span, spaced so the paragraph text stays verbatim. */
function Sentences({ items, from = 0 }: { items: string[]; from?: number }) {
  return items.map((item, index) => (
    <span key={item} style={vars({ "--k": index })}>
      {from + index > 0 ? " " : ""}
      {item}
    </span>
  ));
}

function Paragraph({
  text,
  first,
  closing,
}: {
  text: string;
  first: boolean;
  closing: boolean;
}) {
  const chapter = MOMENTS.chapters.findIndex(({ at }) => text.startsWith(at));
  return (
    <>
      {chapter >= 0 && <Chapter index={chapter} />}
      <Body text={text} first={first} closing={closing} />
    </>
  );
}

/** A chapter mark: numeral, rule, and a phrase from the chapter itself. */
function Chapter({ index }: { index: number }) {
  const chapter = MOMENTS.chapters[index];
  return (
    <h2 className={styles["chapter"]} data-moment>
      <span className={styles["numeral"]} aria-hidden="true">
        {NUMERALS[index]}
      </span>
      <span className={styles["chapterLabel"]}>{chapter?.label}</span>
    </h2>
  );
}

function Body({
  text,
  first,
  closing,
}: {
  text: string;
  first: boolean;
  closing: boolean;
}) {
  if (text.startsWith(MOMENTS.things)) {
    return <ThingsThatExist text={text} />;
  }
  if (text.startsWith(MOMENTS.scaffold)) {
    return (
      <div className={styles["scaffold"]} data-moment>
        <p>{text}</p>
      </div>
    );
  }
  if (text.startsWith(MOMENTS.manifesto)) {
    return (
      <p className={styles["manifesto"]} data-moment>
        <Sentences items={sentences(text)} />
      </p>
    );
  }
  if (text.startsWith(MOMENTS.split)) {
    return (
      <p className={styles["split"]} data-moment>
        <Sentences items={sentences(text)} />
      </p>
    );
  }
  if (text.startsWith(MOMENTS.outputs)) {
    const [opening = text, ...outputs] = sentences(text);
    return (
      <p className={styles["outputs"]} data-moment>
        <span className={styles["outputsLead"]}>{opening}</span>
        <span className={styles["ledger"]}>
          <Sentences items={outputs} from={1} />
        </span>
      </p>
    );
  }
  if (first) {
    const [lede = text, ...rest] = sentences(text);
    return (
      <>
        <p>
          <span className={styles["lede"]}>{lede}</span> {rest.join(" ")}
        </p>
        <Drawing />
      </>
    );
  }

  const kind = closing
    ? "closing"
    : text.startsWith(MOMENTS.crescendo)
      ? "crescendo"
      : isBeat(text)
        ? "beat"
        : "body";
  const rising = MOMENTS.rising.every((word) => text.includes(word));
  const moves = kind !== "body" || rising;
  return (
    <>
      <p
        className={
          kind === "body"
            ? undefined
            : `${styles[kind]} ${text === MOMENTS.takeoff ? styles["takeoff"] : ""}`
        }
        data-moment={moves ? true : undefined}
      >
        {rising ? <RisingWords text={text} /> : text}
      </p>
      {text.startsWith(MOMENTS.collapseAfter) && <Collapse />}
      {text.includes(ESSAY.pullQuote) && <MondayToWednesday />}
    </>
  );
}

/** "startups, cranes, new buildings" rise one after another. */
function RisingWords({ text }: { text: string }) {
  const pattern = new RegExp(`(${MOMENTS.rising.join("|")})`);
  let order = 0;
  return text.split(pattern).map((part, index) =>
    (MOMENTS.rising as readonly string[]).includes(part) ? (
      <span
        // Split positions are fixed for this paragraph.
        key={`${index}${part}`}
        className={styles["rise"]}
        style={vars({ "--k": order++ })}
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** The building develops slowly, the way the memory does. */
function Drawing() {
  return (
    <figure className={styles["drawing"]} data-moment>
      <Image
        src="/places/469-franklin/building.webp"
        alt="Illustration of the building at 469 Franklin"
        width={1672}
        height={941}
        sizes="(max-width: 720px) 100vw, 38rem"
      />
      <figcaption>469 Franklin Street.</figcaption>
    </figure>
  );
}

/** Old costs strike through; the new ones settle in beside them. */
function Collapse() {
  return (
    <div className={styles["collapse"]} data-moment aria-hidden="true">
      {MOMENTS.collapse.map(([was, now], index) => (
        <div
          key={was}
          className={styles["collapseRow"]}
          style={vars({ "--k": index })}
        >
          <span className={styles["was"]}>{was}</span>
          <span className={styles["arrow"]}>→</span>
          <span className={styles["now"]}>{now}</span>
        </div>
      ))}
    </div>
  );
}

/** MON flips, one slow leaf at a time, to WED; then the line rises. */
function MondayToWednesday() {
  return (
    <div className={styles["flip"]} data-moment aria-hidden="true">
      <span className={cn(o13["flaps"], styles["days"])}>
        {(
          [
            ["M", "W"],
            ["O", "E"],
            ["N", "D"],
          ] as const
        ).map(([from, to], index) => (
          <span key={to} className={o13["flap"]} style={vars({ "--k": index })}>
            <span className={styles["from"]}>{from}</span>
            <span className={styles["to"]}>{to}</span>
          </span>
        ))}
      </span>
      <p className={styles["pullQuote"]}>{ESSAY.pullQuote}</p>
    </div>
  );
}

/** Ticks in item by item, like rows arriving on a board. */
function ThingsThatExist({ text }: { text: string }) {
  return (
    <p className={styles["things"]} data-moment>
      <Sentences items={sentences(text)} />
    </p>
  );
}
