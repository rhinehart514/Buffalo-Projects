import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./HubDetails.module.css";

import type { EventAnswer } from "@/events/hubPages";

/** Label and value pairs under a hub page's heading. */
export function HubFacts({
  facts,
}: {
  facts: readonly (readonly [string, ReactNode])[];
}) {
  return (
    <dl className={styles["facts"]}>
      {facts.map(([label, value]) => (
        <div key={label} className={styles["pair"]}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function HubPlaces({
  places,
}: {
  places: readonly {
    name: string;
    address: string | null;
    path: string | null;
  }[];
}) {
  return (
    <ul className={styles["places"]}>
      {places.map((place) => (
        <li key={place.name}>
          {place.path ? (
            <Link href={place.path}>{place.name}</Link>
          ) : (
            place.name
          )}
          {place.address ? `, ${place.address}` : ""}
        </li>
      ))}
    </ul>
  );
}

/** The questions the page answers, worded as people search them. */
export function HubAnswers({ answers }: { answers: readonly EventAnswer[] }) {
  if (answers.length === 0) {
    return null;
  }
  return (
    <section className={styles["answers"]} aria-labelledby="answers">
      <h2 id="answers">Quick answers</h2>
      <dl>
        {answers.map((entry) => (
          <div key={entry.question}>
            <dt>{entry.question}</dt>
            <dd>{entry.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function HubLinks({
  label,
  links,
}: {
  label: string;
  links: readonly { href: string; label: string }[];
}) {
  if (links.length === 0) {
    return null;
  }
  return (
    <nav aria-label={label} className={styles["links"]}>
      <span>{label}:</span>
      {links.map((link) => (
        <Link key={link.href} href={link.href}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
