import styles from "./WaitingOn.module.css";

import { Link } from "@/components/common/Link";
import { counted } from "@/lib/counted";
import { daysSince, waitedWords } from "@/profile/public/record/handoffWords";
import type { WaitingOnItem, WaitingOnRead } from "@/projectRecord/waitingOn";

/*
 * Who the project is waiting on, handoffs and GitHub together, a person at a
 * time. Drawn only when GitHub adds something: with handoffs alone the rows
 * below already say whose move each one is.
 */

export function WaitingOn({ read, now }: { read: WaitingOnRead; now: Date }) {
  const adds = read.groups.some((group) =>
    group.items.some((item) => item.kind !== "handoff" || item.note),
  );
  if (!adds && read.notes.length === 0) {
    return null;
  }
  return (
    <section className={styles["part"]} aria-labelledby="waiting-on-head">
      <h3 id="waiting-on-head" className={styles["head"]}>
        Waiting on
      </h3>
      {adds ? (
        <ul className={styles["groups"]}>
          {read.groups.map(({ who, items, more }) => (
            <li
              key={`${who.kind}-${who.name}-${who.note ?? ""}-${items[0]?.url ?? ""}`}
              className={styles["group"]}
            >
              <span className={styles["who"]}>
                {who.name}
                {who.note ? (
                  <span className={styles["note"]}>{who.note}</span>
                ) : null}
              </span>
              <ul className={styles["items"]}>
                {items.map((item) => (
                  <Item
                    key={`${item.kind}-${item.url}`}
                    item={item}
                    now={now}
                  />
                ))}
                {more > 0 ? (
                  <li className={styles["note"]}>
                    {counted(more, "more", "more")}
                  </li>
                ) : null}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
      {read.notes.map((note) => (
        <p key={note} className={styles["note"]}>
          {note}
        </p>
      ))}
    </section>
  );
}

function Item({ item, now }: { item: WaitingOnItem; now: Date }) {
  const days = waitedWords(daysSince(item.at, now));
  const age =
    item.kind === "handoff"
      ? days
      : days === "today"
        ? "opened today"
        : `opened ${days} ago`;
  return (
    <li className={styles["item"]}>
      {item.kind === "handoff" ? (
        <Link href={new URL(item.url).pathname} className={styles["title"]}>
          {item.title}
        </Link>
      ) : (
        <a
          href={item.url}
          className={styles["title"]}
          rel="noreferrer"
          target="_blank"
        >
          {item.title}
        </a>
      )}
      <span className={styles["note"]}>
        {item.why} · {age}
      </span>
      {item.note ? <span className={styles["note"]}>{item.note}</span> : null}
    </li>
  );
}
