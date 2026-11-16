"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import styles from "./Instrument.module.css";
import { Face, FLOAT, Icon, Key, useReturnFocus } from "./parts";
import { usePublicPagesOpen } from "./ProfileShell";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import type { SharingLevel } from "@/projectImport/model";

/** How far a project can be let out, narrowest first, in the words to show. */
const ALL_LEVELS: readonly {
  readonly level: SharingLevel;
  readonly word: string;
  /** What that level means for the person's page and for calls. */
  readonly means: string;
}[] = [
  {
    level: "private",
    word: "Private",
    means: "Only you. Not on your page or in calls.",
  },
  { level: "team", word: "Team", means: "You and your team can open it." },
  {
    level: "link",
    word: "Link only",
    means: "Anyone with the link can open it. Not on your page.",
  },
  {
    level: "public",
    word: "Public",
    means: "Anyone can open it, and it’s on your public page.",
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
  useReturnFocus(menu);
  const [adding, setAdding] = useState("");
  const [failed, setFailed] = useState(false);
  const projectId = row.projectId;
  // A public project that is also open to calls still reads as public here.
  const current = row.sharing.level === "open" ? "public" : row.sharing.level;
  // While public pages are closed, Public reaches no one: it is offered only
  // to a project already set to it, so that choice can still be seen and left.
  const publicOpen = usePublicPagesOpen();
  const LEVELS = ALL_LEVELS.filter(
    (item) => item.level !== "public" || publicOpen || current === "public",
  );

  // The table shows the change at once, so the menu never waits on the save.
  function apply(level: SharingLevel, named: readonly string[]) {
    if (!projectId) {
      return;
    }
    setFailed(false);
    actions.share(projectId, level, named).catch(() => setFailed(true));
  }

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>("[aria-pressed='true']")?.focus();
    function onDown(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !menu.current?.parentElement?.contains(event.target)
      ) {
        onClose();
      }
    }
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [onClose]);

  if (!projectId || !current) {
    return null;
  }
  const meaning = LEVELS.find((item) => item.level === current)?.means ?? "";
  const seesTeam = current !== "private";

  return (
    <m.div
      ref={menu}
      className={styles["menu"]}
      role="dialog"
      aria-label={`Who can see ${row.name}`}
      style={{ transformOrigin: "24px 0" }}
      // Its keys work only while focus is in it: 1–4 choose a level.
      onKeyDown={(event) => {
        if (
          event.target instanceof HTMLInputElement ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey
        ) {
          return;
        }
        // Up and down walk the levels, as in any menu.
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const options = [
            ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
              `.${styles["option"]}`,
            ),
          ];
          const at = options.findIndex(
            (option) => option === document.activeElement,
          );
          const step = event.key === "ArrowDown" ? 1 : -1;
          const next =
            options[(at + step + options.length) % options.length] ??
            options[0];
          event.preventDefault();
          next?.focus();
          return;
        }
        const picked = LEVELS[Number(event.key) - 1];
        if (picked) {
          event.preventDefault();
          apply(picked.level, row.sharing.named);
        }
      }}
      // Tabbing out of it closes it.
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.parentElement?.contains(event.relatedTarget)
        ) {
          onClose();
        }
      }}
      {...FLOAT}
    >
      <div className={styles["options"]}>
        {LEVELS.map((item, index) => {
          const on = item.level === current;
          return (
            <button
              key={item.level}
              type="button"
              aria-pressed={on}
              className={styles["option"]}
              onClick={() => apply(item.level, row.sharing.named)}
              // Enter chooses and is done; Space chooses and stays.
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  apply(item.level, row.sharing.named);
                  onClose();
                }
              }}
            >
              {/* A reach, not a pass or fail: the word alone, in ink. */}
              <span
                data-tone={
                  !on && item.level === "private" ? "quiet" : undefined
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
          <span className={styles["label"]}>Owner</span>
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
                      className={styles["label"]}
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
                      Remove
                    </button>
                  ) : (
                    <span className={styles["label"]}>Contributor</span>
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
            <span>Anyone with the link</span>
            <span className={styles["label"]}>
              {current === "public" ? "Public" : "Can open"}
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
          {current === "private" ? (
            <Icon name="eyeOff" size={12} weight="regular" />
          ) : null}
          {failed
            ? "Couldn’t change who can see it. Try again."
            : current === "private" && adding.trim()
              ? "Adding someone makes this Team."
              : meaning}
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
