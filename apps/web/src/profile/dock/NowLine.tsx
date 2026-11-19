"use client";

import { AnimatePresence, m } from "motion/react";
import { Link } from "next-view-transitions";

import n from "./NowLine.module.css";
import type { NowLine as Now } from "./nowModel";

import { Face } from "@/components/ui/Face";

/**
 * The one live thing, at the foot of the dock's gutter: folded it is a face
 * (someone just opened your work) or a date (what's next); pointed at or
 * focused, it says the line beside itself, as the dock's labels do.
 */
export function NowLine({ now }: { now: Now | null | undefined }) {
  return (
    <AnimatePresence>
      {now ? (
        <m.div
          key={`${now.lead}${now.what}`}
          className={n["now"]}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ type: "spring", duration: 0.4, bounce: 0.2 }}
        >
          <Link
            href={now.href}
            scroll={false}
            className={n["link"]}
            aria-label={[now.lead, now.what, now.ago].filter(Boolean).join(" ")}
          >
            <span className={n["fold"]} aria-hidden>
              {now.face ? (
                <Face person={now.face} size={28} ring />
              ) : now.date ? (
                <span className={n["date"]}>
                  <i>{now.date.weekday}</i>
                  <b>{now.date.day}</b>
                </span>
              ) : null}
            </span>
            <span className={n["say"]} aria-hidden>
              <b>{now.lead}</b>
              <span>{now.what}</span>
              {now.ago ? <i>{now.ago}</i> : null}
            </span>
          </Link>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
