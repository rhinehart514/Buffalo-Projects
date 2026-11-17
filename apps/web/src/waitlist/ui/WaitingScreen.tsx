"use client";

import Link from "next/link";

import { WaitingBand } from "./WaitingBand";
import css from "./WaitingScreen.module.css";

import fi from "@/profile/Instrument.module.css";
import { Icon } from "@/profile/parts";
import { Screen } from "@/profile/Screen";

/** What a closed part of the workspace is, said to someone waiting in line. */
export interface ClosedPart {
  readonly title: string;
  readonly says: string;
}

/** Name the part of /app a waiting person opened, and when it opens. */
export function closedPart(pathname: string): ClosedPart {
  if (/^\/app\/team(?:\/|$)/u.test(pathname)) {
    return {
      title: "Team opens when you’re let in.",
      says: "A team is the people you make things with, working from one board you all share. Once you’re in, you can start one or join one.",
    };
  }
  if (/^\/app\/project\//u.test(pathname)) {
    return {
      title: "This project’s page opens when you’re let in.",
      says: "The project is on your board, and only you can see it. Its own page, where you share it and send it to people, opens once you’re in.",
    };
  }
  if (/^\/app\/connect\//u.test(pathname)) {
    return {
      title: "Speaking for an organization opens when you’re let in.",
      says: "Once you’re in, you can claim your organization’s page and keep what it says up to date.",
    };
  }
  return {
    title: "This part opens when you’re let in.",
    says: "While you wait, your board is open to you. Sharing, sending, teams and organizations open once you’re in.",
  };
}

/** Everything open to a waiting person besides their board. */
const OPEN_NOW = [
  {
    href: "/app/import",
    name: "Bring in what’s on your GitHub",
    says: "Your repositories land on your board, private to you.",
  },
  {
    href: "/jobs",
    name: "Browse jobs",
    says: "Jobs around Buffalo, open to everyone right now.",
  },
  {
    href: "/events",
    name: "See events",
    says: "What’s on around Buffalo in the weeks ahead.",
  },
  {
    href: "/app/settings",
    name: "Account settings",
    says: "Your email, alerts, and deleting your account.",
  },
] as const;

/**
 * What a person waiting in line sees on a part of /app that isn't open to
 * them yet: what it is, that it opens when they're let in, their place, and
 * the way back to the board they can build on now. Drawn in the profile's
 * own screen, so the dock and the ground are the same as on the board.
 */
export function WaitingScreen({
  pathname,
  place,
}: {
  pathname: string;
  place: number | null;
}) {
  const part = closedPart(pathname);
  return (
    <Screen>
      <div className={css["page"]}>
        <div className={css["lead"]}>
          <div className={fi["header"]}>
            <div className={fi["headerTitle"]}>
              <h1 className={`${fi["title"]} ${css["title"]}`}>{part.title}</h1>
            </div>
          </div>
          <p className={css["says"]}>{part.says}</p>
          <div className={css["go"]}>
            <Link href="/app" className={fi["primary"]}>
              Go to your board
            </Link>
          </div>
        </div>
        <div className={css["side"]}>
          <WaitingBand place={place} />
          <section className={css["plate"]} aria-labelledby="waiting-open">
            <h2 id="waiting-open" className={css["plateHead"]}>
              Open to you while you wait
            </h2>
            <ul className={css["list"]}>
              {OPEN_NOW.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={css["row"]}>
                    <span className={css["rowWords"]}>
                      <span className={css["rowName"]}>{item.name}</span>
                      <span className={css["rowSays"]}>{item.says}</span>
                    </span>
                    <Icon name="chevronRight" size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Screen>
  );
}
