/** The same product where the work happens. What you type here lands on the same record as everything else, because it is the same record. */
import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { cx } from "../cx";
import { Blank, Tap } from "../Tap";

import { CaretRight } from "@/icons";
export type Ln = {
  by: "you" | "bp" | "tool";
  text: string;
  list?: { title: string; sub: string; go?: () => void }[];
  yes?: { title: string; pairs: [string, string][] };
};
export function Editor({
  lines,
  run,
  tries,
}: {
  lines: Ln[];
  run: (x: string) => void;
  tries: string[];
}) {
  const [q, setQ] = useState(""),
    end = useRef<HTMLDivElement>(null),
    past = useRef<string[]>([]),
    at = useRef(0),
    first = useRef(lines.length);
  useEffect(() => {
    if (end.current && lines.length > first.current) {
      end.current.parentElement!.scrollTo({ top: 1e6, behavior: "smooth" });
    }
  }, [lines.length]);
  const go = (x: string) => {
    if (!x.trim()) {
      return;
    }
    past.current.push(x);
    at.current = past.current.length;
    run(x.trim());
    setQ("");
  };
  return (
    <section className={cx("term")} aria-label="Your terminal">
      <header>
        <i />
        <i />
        <i />
        <b>your terminal</b>
      </header>
      <div className={cx("scr")} aria-live="polite">
        {lines.map((l, i) => (
          <m.div
            key={i}
            className={cx("ln " + l.by)}
            initial={i < first.current ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <p>{l.text}</p>
            {l.list && (
              <ol>
                {l.list.map((x, k) => (
                  <li key={k}>
                    <Tap disabled={!x.go} onClick={x.go}>
                      <b>{x.title}</b>
                      <span>{x.sub}</span>
                    </Tap>
                  </li>
                ))}
              </ol>
            )}
            {l.yes && (
              <div className={cx("ycard")}>
                <b>{l.yes.title}</b>
                {l.yes.pairs.map(([a, b]) => (
                  <span key={a}>
                    <em>{a}</em>
                    <u>{b}</u>
                  </span>
                ))}
              </div>
            )}
          </m.div>
        ))}
        <div ref={end} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(q);
        }}
      >
        <CaretRight size={18} weight="bold" />
        <Blank
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              at.current = Math.max(
                0,
                Math.min(
                  past.current.length,
                  at.current + (e.key === "ArrowUp" ? -1 : 1),
                ),
              );
              setQ(past.current[at.current] || "");
            }
          }}
          placeholder="Say anything"
          aria-label="Type to your agent"
          autoComplete="off"
          spellCheck={false}
        />
      </form>
      <div className={cx("tries")}>
        {tries.map((x) => (
          <Tap key={x} onClick={() => go(x)}>
            {x}
          </Tap>
        ))}
      </div>
    </section>
  );
}
