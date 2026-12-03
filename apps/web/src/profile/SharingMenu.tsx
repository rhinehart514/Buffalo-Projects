"use client";

import { useRef, useState } from "react";

import { Line } from "./OfferingComposer";
import { usePublicPagesOpen } from "./ProfileShell";
import share from "./ProjectSharing.module.css";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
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
 * What the project's page shows anyone who can open it, read from what that
 * page renders (profile/public/project/ProjectPage) and only the parts this
 * project has. Link only and Public show the same page; Public adds credit
 * both sides confirmed. Pure.
 */
export function whatThePageShows(
  row: Pick<ProjectRow, "line" | "domain" | "linked">,
): { readonly words: string; readonly publicOnly?: true }[] {
  return [
    { words: "Its name" },
    ...(row.line ? [{ words: "Its one line" }] : []),
    ...(row.domain
      ? [{ words: `Its address, ${row.domain}, and Live when it answers` }]
      : []),
    ...(row.linked ? [] : [{ words: "Its code on GitHub" }]),
    { words: "Your name, linking to your page" },
    { words: "Asks you publish" },
    {
      words: row.linked
        ? "Work you log"
        : "Work you log, and its GitHub releases",
    },
    { words: "Facts read about it, each with its source" },
    { words: "People credited, once you both say yes", publicOnly: true },
    { words: "Vouches for it, marked as not confirmed", publicOnly: true },
  ];
}

/**
 * Who can see a project, on a sheet over the page. Choosing a level takes
 * effect at once and the list under it shows who can see the project as a
 * result, so the choice is read back before the sheet closes.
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
  const [adding, setAdding] = useState("");
  // The cursor starts on the chosen level, so 1 to 4 and the arrows work at once.
  const chosen = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  const projectId = row.projectId;
  const current = row.sharing.level;
  // While public pages are closed, Public reaches no one: it is offered only
  // to a project already set to it, so that choice can still be seen and left.
  const publicOpen = usePublicPagesOpen();
  const LEVELS = ALL_LEVELS.filter(
    (item) => item.level !== "public" || publicOpen || current === "public",
  );

  // The page shows the change at once, so the sheet never waits on the save.
  function apply(level: SharingLevel, named: readonly string[]) {
    if (!projectId) {
      return;
    }
    setFailed(false);
    actions.share(projectId, level, named).catch(() => setFailed(true));
  }

  if (!projectId || !current) {
    return null;
  }
  const meaning = LEVELS.find((item) => item.level === current)?.means ?? "";
  const seesTeam = current !== "private";
  const outside = current === "link" || current === "public";
  const shows = whatThePageShows(row);

  return (
    <Sheet
      title={`Who can see ${row.name}`}
      initialFocus={chosen}
      onClose={onClose}
    >
      <div className={sheet["composer"]}>
        <div className={sheet["body"]}>
          <div
            className={share["levels"]}
            role="radiogroup"
            aria-label="Who can open it"
          >
            {LEVELS.map((item) => {
              const on = item.level === current;
              return (
                <button
                  key={item.level}
                  type="button"
                  ref={on ? chosen : undefined}
                  role="radio"
                  aria-checked={on}
                  className={share["level"]}
                  onClick={() => apply(item.level, row.sharing.named)}
                  // 1 to 4 choose a level; up and down walk them.
                  onKeyDown={(event) => {
                    if (event.metaKey || event.ctrlKey || event.altKey) {
                      return;
                    }
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      const options = [
                        ...(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                          "[role=radio]",
                        ) ?? []),
                      ];
                      const at = options.indexOf(event.currentTarget);
                      const step = event.key === "ArrowDown" ? 1 : -1;
                      event.preventDefault();
                      options[
                        (at + step + options.length) % options.length
                      ]?.focus();
                      return;
                    }
                    const picked = LEVELS[Number(event.key) - 1];
                    if (picked) {
                      event.preventDefault();
                      apply(picked.level, row.sharing.named);
                    }
                  }}
                >
                  <span className={share["word"]}>
                    {item.word}
                    {item.level === "team" && row.sharing.team.length > 0 ? (
                      <span className={share["faces"]}>
                        {row.sharing.team.slice(0, 3).map((member) => (
                          <Face key={member.name} person={member} size={18} />
                        ))}
                      </span>
                    ) : null}
                  </span>
                  <span className={share["means"]}>{item.means}</span>
                  <span className={share["mark"]}>
                    {on ? <Icon name="check" size={16} /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          <Line
            label={
              outside
                ? "What anyone with the link sees"
                : "What Link only and Public show"
            }
          >
            <ul className={share["shows"]}>
              {shows.map((item) => (
                <li key={item.words}>
                  {item.words}
                  {item.publicOnly && current !== "public" ? (
                    <span className={share["role"]}> · Public only</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </Line>

          <Line label="Who can see it now">
            <ul className={share["people"]}>
              <li>
                <Face
                  person={you ?? { name: "You", initials: "Y", photo: null }}
                  size={24}
                />
                <span>You</span>
                <span className={share["role"]}>Owner</span>
              </li>
              {seesTeam
                ? row.sharing.team.map((member) => {
                    const named = row.sharing.named.includes(member.name);
                    return (
                      <li key={member.name}>
                        <Face person={member} size={24} />
                        <span>{member.name}</span>
                        {named ? (
                          <button
                            type="button"
                            className={sheet["textMove"]}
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
                          <span className={share["role"]}>Teammate</span>
                        )}
                      </li>
                    );
                  })
                : null}
              {current === "link" || current === "public" ? (
                <li>
                  <Face
                    person={{
                      name: "Anyone with the link",
                      initials: "",
                      photo: null,
                      anyone: true,
                    }}
                    size={24}
                  />
                  <span>Anyone with the link</span>
                  <span className={share["role"]}>
                    {current === "public" ? "Public" : "Can open"}
                  </span>
                </li>
              ) : null}
            </ul>
          </Line>

          <Line label="Add someone by name">
            <form
              className={share["add"]}
              noValidate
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
              <Input
                variant="surface"
                className={sheet["text"]}
                aria-label="Add someone by name"
                placeholder="Their name"
                maxLength={80}
                autoComplete="off"
                value={adding}
                onChange={(event) => setAdding(event.target.value)}
              />
              <Button
                variant="move-quiet"
                type="submit"
                disabled={!adding.trim()}
              >
                Add
              </Button>
            </form>
          </Line>
          {failed ? (
            <p role="alert" className={sheet["failed"]}>
              Couldn’t change who can see it. Try again.
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            {current === "private" && adding.trim()
              ? "Adding someone makes this Team."
              : meaning}
          </p>
          <Button variant="move" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
