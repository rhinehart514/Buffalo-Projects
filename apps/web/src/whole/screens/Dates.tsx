/** What has a day on it, in the order the days come. */
import type { ReactNode } from "react";

import { cx } from "../cx";
import type { Find } from "../model/engine";

import { say } from "./parts";

/** The day it happens or closes; empty when its page gives none. */
export const dayOf = (f: Find): string => f.when?.date || f.due || "";

export interface Dated {
  readonly key: string;
  readonly at: string;
  readonly tile: ReactNode;
}

export function Dates({ list, day }: { list: readonly Dated[]; day: string }) {
  return (
    <ol className={cx("rail")}>
      {[...new Set(list.map(({ at }) => at))].map((at) => {
        const [month, date] = say(at).split(" "),
          n = Math.round((Date.parse(at) - Date.parse(day)) / 864e5);
        return (
          <li key={at}>
            <time dateTime={at}>
              <b>{date}</b>
              <small>{month}</small>
              <em>{n < 1 ? "today" : n === 1 ? "tomorrow" : `${n} days`}</em>
            </time>
            <div className={cx("grid")}>
              {list
                .filter((x) => x.at === at)
                .map(({ key, tile }) => (
                  <div key={key}>{tile}</div>
                ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
