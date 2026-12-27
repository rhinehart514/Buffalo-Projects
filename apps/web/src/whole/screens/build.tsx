/** The first minute with any project: say what kind of thing it is if we couldn't tell, tap what exists, and watch what that opens. */
import { m } from "motion/react";
import type { ReactNode } from "react";

import { cx } from "../cx";
import type { Thing } from "../model/engine";
import * as K from "../model/projectKinds";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { Glyph } from "./parts";

import { ArrowRight, Check } from "@/icons";

export function Start({
  t,
  list,
  pick,
  toggle,
  done,
  first,
}: {
  /** What the official rules say comes first, when there are any. */
  first?: ReactNode;
  t: Thing;
  /** What's open to it now. */
  list: ReactNode;
  pick: (k: string) => void;
  toggle: (id: string) => void;
  done: () => void;
}) {
  const ps = K.partsOf(t);
  return (
    <div className={cx(t.kin ? "two begin" : "two begin ask1")}>
      <div className={cx("talk")}>
        {first}
        <m.section
          className={cx(first ? "qcard havec under_" : "qcard havec")}
          key={t.kin || "?"}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          {!t.kin ? (
            <>
              <h2>Which is closest?</h2>
              <div className={cx("prt")}>
                {Object.entries(K.KINDS).map(([k, x]) => (
                  <Tap key={k} onClick={() => pick(k)}>
                    <Glyph t={{ ...t, icon: x.icon }} s={19} />
                    {x.name}
                  </Tap>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2>What’s done so far?</h2>
              <div
                className={cx("prt pick_")}
                role="group"
                aria-label="What’s done so far"
              >
                {ps.map((p) => (
                  <Tap
                    key={p.id}
                    aria-pressed={t.have.includes(p.id)}
                    onClick={() => toggle(p.id)}
                  >
                    <i>
                      {t.have.includes(p.id) && (
                        <Check size={15} weight="bold" />
                      )}
                    </i>
                    {p.name}
                  </Tap>
                ))}
              </div>
              <div className={cx("acts")}>
                <Tap look="btn" onClick={done}>
                  {t.have.length ? "That’s it" : "Nothing yet"}
                  <ArrowRight size={19} weight="bold" />
                </Tap>
              </div>
            </>
          )}
        </m.section>
        {t.kin && (
          <Tap look="lnk notit" onClick={() => pick("")}>
            Not {K.KINDS[t.kin]!.name.replace(/^./, (x) => x.toLowerCase())}?
          </Tap>
        )}
      </div>
      <div className={cx("lists")}>{t.kin && list}</div>
    </div>
  );
}
