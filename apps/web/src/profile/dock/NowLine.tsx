"use client";

import { AnimatePresence, m } from "motion/react";
import { Link } from "next-view-transitions";

import n from "./NowLine.module.css";
import type { NowLine as Now } from "./nowModel";

/** The one live line at the foot of the dock. Says one thing, or nothing. */
export function NowLine({ now }: { now: Now | null | undefined }) {
  return (
    <AnimatePresence>
      {now ? (
        <m.div
          key={`${now.lead}${now.what}`}
          className={n["now"]}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ type: "spring", duration: 0.4, bounce: 0 }}
        >
          <Link href={now.href} scroll={false} className={n["link"]}>
            <b>{now.lead}</b> <span>{now.what}</span>
            {now.ago ? <i>{now.ago}</i> : null}
          </Link>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
