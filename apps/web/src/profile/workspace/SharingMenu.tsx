"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import styles from "./Instrument.module.css";
import { Face, FLOAT, Icon, Key } from "./parts";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import type { SharingLevel } from "@/projectImport/model";

/** How far a project can be let out, narrowest first, in the words to show. */
const LEVELS: readonly {
  readonly level: SharingLevel;
  readonly word: string;
  /** What that level means for the person's page and for calls. */
  readonly means: string;
  readonly good?: true;
}[] = [
  {
    level: "private",
    word: "Private",
    means: "Off your page and out of calls",
  },
  { level: "team", word: "Team", means: "Only the people here can open it" },
  {
    level: "link",
    word: "Link only",
    means: "Anyone you hand the link · off your page",
  },
  {
    level: "public",
    word: "Public page",
    means: "Shown on your public page",
    good: true,
  },
];

/**
 * The sharing menu under a row's Shared cell. Choosing a level takes effect
 * at once and the list under it shows who can see the project as a result,
 * so the choice is read back before the menu closes.
 */
export function SharingMenu({
  row,
  actions,
  you,
  onClose,
}: {
  row: ProjectRow;
  actions: ProfileActions;
  you: PersonRef | null;
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState("");
  const [failed, setFailed] = useState(false);
  const projectId = row.projectId;
  // A public project that is also open to calls still reads as public here.
  const current = row.sharing.level === "open" ? "public" : row.sharing.level;

  // The table shows the change at once, so the menu never waits on the save.
  function apply(level: SharingLevel, named: readonly string[]) {
    if (!projectId) {
      return;
    }
    setFailed(false);
    actions.share(projectId, level, named).catch(() => setFailed(true));
  }
  // The key handler is bound once; it reaches the latest `apply` through this.
  const latest = useRef<typeof apply | null>(null);
  useEffect(() => {
    latest.current = apply;
  });

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>("[aria-checked='true']")?.focus();
    function onKey(event: KeyboardEvent) {
      const typing = event.target instanceof HTMLInputElement;
      const index = Number(event.key) - 1;
      const picked = typing ? undefined : LEVELS[index];
      if (picked) {
        latest.current?.(picked.level, row.sharing.named);
      } else if (event.key === "Enter" && !typing) {
        event.preventDefault();
        onClose();
      }
    }
    function onDown(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !menu.current?.parentElement?.contains(event.target)
      ) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [onClose, row.sharing.named]);

  if (!projectId || !current) {
    return null;
  }
  const meaning = LEVELS.find((item) => item.level === current)?.means ?? "";
  const seesTeam = current !== "private";

  return (
    <m.div
      ref={menu}
      className={styles["menu"]}
      role="menu"
      aria-label={`Who can see ${row.name}`}
      style={{ transformOrigin: "24px 0" }}
      {...FLOAT}
    >
      <div className={styles["options"]}>
        {LEVELS.map((item, index) => {
          const on = item.level === current;
          return (
            <button
              key={item.level}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={styles["option"]}
              onClick={() => apply(item.level, row.sharing.named)}
            >
              {item.level === "team" ? <Icon name="lock" size={13} /> : null}
              <span
                data-tone={
                  on
                    ? undefined
                    : item.good
                      ? "good"
                      : item.level === "private"
                        ? "quiet"
                        : undefined
                }
              >
                {item.word}
              </span>
              {item.level === "team" && row.sharing.team.length > 0 ? (
                <span className={styles["faces"]} data-stack="true">
                  {row.sharing.team.slice(0, 3).map((member) => (
                    <Face key={member.name} person={member} size={18} />
                  ))}
                </span>
              ) : null}
              {on ? <Icon name="check" size={14} /> : null}
              <Key>{String(index + 1)}</Key>
            </button>
          );
        })}
      </div>

      <div className={styles["preview"]}>
        <span className={styles["label"]}>Who can see it</span>
        <div className={styles["member"]}>
          <Face
            person={you ?? { name: "You", initials: "Y", photo: null }}
            size={22}
          />
          <span>You</span>
          <span className={styles["mono10"]}>owner</span>
        </div>
        {seesTeam
          ? row.sharing.team.map((member) => {
              const named = row.sharing.named.includes(member.name);
              return (
                <div key={member.name} className={styles["member"]}>
                  <Face person={member} size={22} />
                  <span>{member.name}</span>
                  {named ? (
                    <button
                      type="button"
                      className={styles["mono10"]}
                      aria-label={`Take ${member.name} off ${row.name}`}
                      onClick={() =>
                        apply(
                          current,
                          row.sharing.named.filter(
                            (name) => name !== member.name,
                          ),
                        )
                      }
                    >
                      remove
                    </button>
                  ) : (
                    <span className={styles["mono10"]}>commits</span>
                  )}
                </div>
              );
            })
          : null}
        {current === "link" || current === "public" ? (
          <div className={styles["member"]}>
            <Face
              person={{
                name: "Anyone with the link",
                initials: "",
                photo: null,
                anyone: true,
              }}
              size={22}
            />
            <span>Anyone with a link</span>
            <span className={styles["mono10"]}>
              {current === "public" ? "public" : "can open"}
            </span>
          </div>
        ) : null}
        <form
          className={styles["add"]}
          onSubmit={(event) => {
            event.preventDefault();
            const name = adding.trim();
            if (!name) {
              return;
            }
            apply(current === "private" ? "team" : current, [
              ...new Set([...row.sharing.named, name]),
            ]);
            setAdding("");
          }}
        >
          <Icon name="plus" size={14} />
          <input
            aria-label="Add someone by name or @github"
            placeholder="Add by name or @github"
            maxLength={80}
            value={adding}
            onChange={(event) => setAdding(event.target.value)}
          />
        </form>
        <p className={styles["note"]} role={failed ? "alert" : undefined}>
          {current === "private" ? <Icon name="eyeOff" size={12} /> : null}
          {failed ? "That didn’t save. Try again." : meaning}
        </p>
      </div>

      <div className={styles["foot"]}>
        <span>
          <Key>↵</Key>done
        </span>
        <span>
          <Key>esc</Key>close
        </span>
      </div>
    </m.div>
  );
}
