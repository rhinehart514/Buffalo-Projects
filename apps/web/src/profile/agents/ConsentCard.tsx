import type { ReactNode } from "react";

import styles from "./ConsentCard.module.css";

import { BrandMark } from "@/components/patterns/Instrument";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Plate } from "@/components/ui/Plate";
import {
  BellSimple,
  Calendar,
  Clock,
  Eye,
  Layers3,
  PenLine,
  Plugs,
  Send,
  UserRound,
  Users,
  X,
} from "@/icons";
import { agentMarkOf } from "@/profile/marks";
import type { ConsentIcon, ConsentLine } from "@/projectRecord/consentLines";

/*
 * The one consent card (12/14) for every way an agent signs in: an app over
 * OAuth on /oauth/authorize and the terminal on /cli/login. It names the
 * agent, then lists exactly what the server will grant, a line and an icon
 * each, then what it never can, then Allow and Cancel. The lines come from
 * `projectRecord/consentLines`, derived from the granted scopes.
 */

const ICONS: Readonly<Record<ConsentIcon, ReactNode>> = {
  read: <Eye size={16} aria-hidden="true" />,
  record: <PenLine size={16} aria-hidden="true" />,
  sources: <Plugs size={16} aria-hidden="true" />,
  team: <Users size={16} aria-hidden="true" />,
  reach: <Layers3 size={16} aria-hidden="true" />,
  time: <Clock size={16} aria-hidden="true" />,
  profile: <UserRound size={16} aria-hidden="true" />,
  events: <Calendar size={16} aria-hidden="true" />,
  asks: <Send size={16} aria-hidden="true" />,
  notices: <BellSimple size={16} aria-hidden="true" />,
};

export function ConsentCard({
  agent,
  can,
  cannot,
  signedInAs,
  note,
  error,
  actions,
}: {
  /** The agent's name as it will show on Agents: "Claude", "Buffalo CLI". */
  agent: string;
  can: readonly ConsentLine[];
  cannot: readonly string[];
  signedInAs: string;
  /** One line under the lists: where it shows and how to switch it off. */
  note: ReactNode;
  error?: string | null;
  /** Allow, then Cancel. */
  actions: ReactNode;
}) {
  const mark = agentMarkOf(agent);
  const isTerm = (item: ConsentLine) =>
    item.icon === "reach" || item.icon === "time";
  return (
    <Plate radius="lg" padding="lg" className="flex flex-col gap-5">
      <div className={styles["head"]}>
        <span className={styles["marks"]} aria-hidden="true">
          <span className={styles["mark"]}>
            <BrandMark name={mark.name} label={agent} size={20} />
          </span>
          <span className={styles["join"]} />
          <span className={styles["mark"]}>
            <BuffaloProjectsMark className="size-5" />
          </span>
        </span>
        <p className={styles["who"]}>
          <span className={styles["agent"]}>{agent}</span> will act as{" "}
          {signedInAs}
        </p>
      </div>

      <section aria-labelledby="consent-can" className={styles["section"]}>
        <h2 id="consent-can" className="eyebrow-strong">
          It will be able to
        </h2>
        <ul className={styles["lines"]}>
          {can
            .filter((item) => !isTerm(item))
            .map((item) => (
              <li key={item.line}>
                <span className={styles["glyph"]}>{ICONS[item.icon]}</span>
                <span>{item.line}</span>
              </li>
            ))}
        </ul>
      </section>

      <section aria-labelledby="consent-terms" className={styles["section"]}>
        <h2 id="consent-terms" className="eyebrow-strong">
          Where and for how long
        </h2>
        <ul className={styles["lines"]}>
          {can.filter(isTerm).map((item) => (
            <li key={item.line}>
              <span className={styles["glyph"]}>{ICONS[item.icon]}</span>
              <span>{item.line}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="consent-cannot" className={styles["section"]}>
        <h2 id="consent-cannot" className="eyebrow-strong">
          It can’t
        </h2>
        <ul className={styles["lines"]} data-never="">
          {cannot.map((line) => (
            <li key={line}>
              <span className={styles["glyph"]}>
                <X size={16} aria-hidden="true" />
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className={styles["note"]}>{note}</p>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
      <div className={styles["actions"]}>{actions}</div>
    </Plate>
  );
}
