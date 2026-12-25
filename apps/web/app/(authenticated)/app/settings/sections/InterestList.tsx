"use client";

import { useEffect, useState } from "react";

import s from "../components/Settings.module.css";
import { SettingsInlineAction, SettingsRow } from "../components/SettingsAtoms";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { interestClient } from "@/interest/client";
import type { Interest, InterestLevel } from "@/interest/contracts";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

const WORDS: Record<InterestLevel, string> = {
  follow: "Following",
  notify: "Telling you",
  interested: "Interested",
};

const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: BUFFALO_TIME_ZONE,
});

/** What the person has told Organizations, roles and events, with a way to end each. */
export function InterestList() {
  const [items, setItems] = useState<Interest[] | null>(null);

  useEffect(() => {
    interestClient
      .mine()
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  if (!items?.length) {
    return null;
  }

  async function act(item: Interest, action: "renew" | "withdraw") {
    try {
      if (action === "withdraw") {
        await interestClient.withdraw(item.target);
        setItems((current) =>
          (current ?? []).filter(
            (other) =>
              other.target.kind !== item.target.kind ||
              other.target.id !== item.target.id,
          ),
        );
        return;
      }
      await interestClient.express({
        target: item.target,
        level: item.level,
        shared: item.shared,
        note: item.note,
        label: item.label,
        href: item.href,
      });
      setItems(await interestClient.mine());
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t change that. Try again.",
        irreversible: true,
      });
    }
  }

  return (
    <SettingsRow>
      <p className={s["name"]}>What you’ve told Organizations</p>
      <ul className="mt-1 flex flex-col">
        {items.map((item) => (
          <li
            key={`${item.target.kind}:${item.target.id}`}
            className={s["bodyRow"]}
          >
            <div className="min-w-0">
              <p className={s["says"]}>
                <Link href={item.href}>{item.label || item.href}</Link>
              </p>
              <p className={s["note"]}>
                {WORDS[item.level]}
                {item.shared ? " · your name is shared" : ""}
                {" · ends "}
                {day.format(new Date(item.expiresAt))}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <SettingsInlineAction onClick={() => void act(item, "renew")}>
                Renew
              </SettingsInlineAction>
              <SettingsInlineAction onClick={() => void act(item, "withdraw")}>
                Withdraw
              </SettingsInlineAction>
            </div>
          </li>
        ))}
      </ul>
    </SettingsRow>
  );
}
