"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";

import styles from "./Instrument.module.css";
import { Bars, Face, Key, Lines, Reply } from "./parts";
import type { ProjectRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { WANT_WORDS, wantKindSchema, type WantKind } from "@/wants/contracts";

type Opened = {
  readonly row: string;
  readonly part: "shared" | "fits" | "next" | "send";
} | null;

/** What you're after, asked once on arrival and again when it has gone old. */
function Arrival({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const [chosen, setChosen] = useState<readonly WantKind[]>(model.wants.wants);
  const [busy, setBusy] = useState(false);
  return (
    <div className={styles["column"]}>
      {!model.connected ? (
        <div className={styles["block"]}>
          <p className={styles["mono"]}>1 of 2</p>
          <h1 className={styles["display"]}>What did you make?</h1>
          <div className={styles["actions"]}>
            <Link href="/app/import" className={styles["primary"]}>
              Connect GitHub
            </Link>
            <span className={styles["mono"]}>
              it reads your repositories and nothing is public until you send it
            </span>
          </div>
        </div>
      ) : null}
      <div className={styles["block"]}>
        <p className={styles["mono"]}>
          {model.connected ? "one question" : "2 of 2"}
        </p>
        <h2 className={styles["title"]}>What do you want it to do for you?</h2>
        <ul className={styles["choices"]}>
          {wantKindSchema.options.map((want) => {
            const on = chosen.includes(want);
            return (
              <li key={want}>
                <button
                  type="button"
                  className={styles["choice"]}
                  aria-pressed={on}
                  onClick={() =>
                    setChosen((current) =>
                      on
                        ? current.filter((item) => item !== want)
                        : [...current, want],
                    )
                  }
                >
                  <span>
                    <span className={styles["box"]} data-on={on} aria-hidden>
                      {on ? "✓" : ""}
                    </span>
                    {WANT_WORDS[want].choice}
                  </span>
                  <span className={styles["mono"]}>
                    {WANT_WORDS[want].says.toLowerCase()}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className={styles["actions"]}>
          <button
            type="button"
            className={styles["primary"]}
            disabled={busy || chosen.length === 0}
            onClick={() => {
              setBusy(true);
              void actions
                .saveWants({ wants: [...chosen], terms: model.wants.terms })
                .finally(() => setBusy(false));
            }}
          >
            Start
            <Key>↵</Key>
          </button>
          <span className={styles["mono"]}>
            then you can leave · it keeps working and tells you when something
            opens
          </span>
        </div>
      </div>
    </div>
  );
}

/** Send one project to one person: a name, a line, and the link to hand them. */
function SendForm({
  row,
  actions,
  onClose,
}: {
  row: ProjectRow;
  actions: ProfileActions;
  onClose: () => void;
}) {
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!row.projectId) {
    return null;
  }
  const projectId = row.projectId;
  if (link) {
    return (
      <div className={styles["form"]}>
        <p className={styles["lead"]}>
          Hand {to} this link. They need no account, and you’ll see when they
          open it.
        </p>
        <span className={styles["well"]}>
          <input
            readOnly
            value={link}
            aria-label="Link to send"
            className={styles["linkField"]}
            onFocus={(event) => event.currentTarget.select()}
          />
        </span>
        <div className={styles["actions"]}>
          <button
            type="button"
            className={styles["primary"]}
            onClick={() => {
              void navigator.clipboard.writeText(link).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            {copied ? "Copied" : "Copy link"}
            <Key>c</Key>
          </button>
          <button type="button" className={styles["quiet"]} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }
  return (
    <form
      className={styles["form"]}
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setFailed(false);
        actions
          .send({
            projectId,
            projectName: row.name,
            to: to.trim(),
            note: note.trim(),
          })
          .then(setLink, () => setFailed(true))
          .finally(() => setBusy(false));
      }}
    >
      <label className={styles["well"]}>
        <span className={styles["mono"]}>send {row.name.toLowerCase()} to</span>
        <input
          required
          maxLength={160}
          autoComplete="off"
          placeholder="Their name"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </label>
      <label className={styles["well"]}>
        <span className={styles["mono"]}>a line from you</span>
        <textarea
          rows={2}
          maxLength={600}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <p className={styles["mono"]}>
        they see this project and what stands behind it · not your other
        projects · they can ask you a question
      </p>
      <div className={styles["actions"]}>
        <button
          type="submit"
          className={styles["primary"]}
          disabled={busy || !to.trim()}
        >
          Get the link
          <Key>↵</Key>
        </button>
        <button type="button" className={styles["quiet"]} onClick={onClose}>
          Close
          <Key>esc</Key>
        </button>
        {failed ? (
          <span className={styles["mono"]} role="alert">
            that didn’t go through
          </span>
        ) : null}
      </div>
    </form>
  );
}

function Row({
  row,
  opened,
  selected,
  onOpen,
  onSelect,
  actions,
}: {
  row: ProjectRow;
  opened: Opened;
  selected: boolean;
  onOpen: (next: Opened) => void;
  onSelect: () => void;
  actions: ProfileActions;
}) {
  const mine = opened?.row === row.id ? opened.part : null;
  const toggle = (part: NonNullable<Opened>["part"]) =>
    onOpen(mine === part ? null : { row: row.id, part });
  return (
    <Fragment>
      <div className={styles["row"]} role="row">
        <div className={styles["project"]} role="rowheader">
          {row.projectId ? (
            <button
              type="button"
              className={styles["select"]}
              role="checkbox"
              aria-checked={selected}
              aria-label={`Select ${row.name}`}
              onClick={onSelect}
            >
              <span className={styles["box"]} data-on={selected} aria-hidden>
                {selected ? "✓" : ""}
              </span>
            </button>
          ) : null}
          <span className={styles["glyph"]} aria-hidden>
            {row.icon ? (
              <img src={row.icon} alt="" />
            ) : (
              row.name.trim()[0]?.toUpperCase()
            )}
          </span>
          <span className={styles["name"]}>{row.name}</span>
        </div>
        <div
          role="cell"
          data-label="Shared"
          data-empty={row.shared.word === ""}
        >
          {row.shared.word ? (
            <button
              type="button"
              className={styles["cell"]}
              aria-expanded={mine === "shared"}
              onClick={() =>
                row.sharedLines.length > 0 ? toggle("shared") : toggle("send")
              }
            >
              <span className={styles["word"]} data-tone={row.shared.tone}>
                {row.shared.word}
              </span>
            </button>
          ) : null}
        </div>
        <div role="cell" data-label="Opens" data-empty={row.opensTotal === 0}>
          <span className={styles["cell"]}>
            <Bars
              weeks={row.opens}
              label={`${row.opensTotal} opens in twelve weeks`}
            />
            {row.opensTotal > 0 ? (
              <span className={styles["mono"]}>{row.opensTotal}</span>
            ) : null}
          </span>
        </div>
        <div
          role="cell"
          data-label="People"
          data-empty={row.people.length === 0}
        >
          {row.people.length > 0 ? (
            <Link href="/app/people" className={styles["cell"]}>
              <span className={styles["faces"]}>
                {row.people.map((person) => (
                  <Face key={person.name} person={person} />
                ))}
              </span>
              {row.morePeople > 0 ? (
                <span className={styles["mono"]}>+{row.morePeople}</span>
              ) : null}
            </Link>
          ) : (
            <span className={styles["mono"]}>–</span>
          )}
        </div>
        <div role="cell" data-label="Fits" data-empty={row.fits === null}>
          {row.fits ? (
            <button
              type="button"
              className={styles["cell"]}
              aria-expanded={mine === "fits"}
              onClick={() => toggle("fits")}
            >
              <span className={styles["nextText"]}>{row.fits.word}</span>
              {row.fits.more > 0 ? (
                <span className={styles["mono"]}>+{row.fits.more}</span>
              ) : null}
            </button>
          ) : (
            <span className={styles["mono"]}>–</span>
          )}
        </div>
        <div
          role="cell"
          className={styles["next"]}
          data-empty={row.next.text === ""}
        >
          {row.next.question ? (
            <button
              type="button"
              className={styles["cell"]}
              aria-expanded={mine === "next"}
              onClick={() => toggle("next")}
            >
              <span className={styles["nextText"]} data-tone={row.next.tone}>
                {row.next.text}
              </span>
              <Key>↵</Key>
            </button>
          ) : row.next.href ? (
            <Link href={row.next.href} className={styles["cell"]}>
              <span className={styles["nextText"]}>{row.next.text}</span>
            </Link>
          ) : row.next.text === "Send it to someone" ? (
            <button
              type="button"
              className={styles["cell"]}
              aria-expanded={mine === "send"}
              onClick={() => toggle("send")}
            >
              <span className={styles["nextText"]}>{row.next.text}</span>
              <Key>p</Key>
            </button>
          ) : (
            <span className={styles["cell"]}>
              <span className={styles["nextText"]} data-tone={row.next.tone}>
                {row.next.text}
              </span>
            </span>
          )}
          {row.next.meta ? (
            <span className={styles["mono"]}>
              {row.next.meta.toLowerCase()}
            </span>
          ) : null}
        </div>
      </div>
      {mine ? (
        <div className={styles["opened"]}>
          {mine === "next" && row.next.question ? (
            <>
              <p className={styles["statement"]}>{row.next.text}</p>
              <Reply
                key={row.next.question.id}
                question={row.next.question}
                onAnswer={async (question, answer, note) => {
                  await actions.answer(question, answer, note);
                  onOpen(null);
                }}
              />
            </>
          ) : mine === "send" ? (
            <SendForm
              row={row}
              actions={actions}
              onClose={() => onOpen(null)}
            />
          ) : mine === "fits" ? (
            <Lines
              lines={row.fitLines}
              actions={actions}
              label={`What ${row.name} fits`}
            />
          ) : (
            <>
              <Lines
                lines={row.sharedLines}
                actions={actions}
                label={`Who has ${row.name}`}
              />
              {row.projectId ? (
                <div className={styles["actions"]}>
                  <button
                    type="button"
                    className={styles["quiet"]}
                    onClick={() => onOpen({ row: row.id, part: "send" })}
                  >
                    Send to someone else
                    <Key>p</Key>
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </Fragment>
  );
}

/**
 * Projects: the table at the centre of the profile. A row is something you
 * made. Reading across: who it is shared with, how often it was opened, who it
 * reached, what it fits, and the one thing it needs. Rows that need you sit on
 * the raised plate. A cell opens in place under its row. Selecting rows brings
 * the dark capsule with what can be done to them.
 */
export function ProjectsScreen({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const [opened, setOpened] = useState<Opened>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [find, setFind] = useState("");
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing =
        event.target instanceof HTMLElement &&
        ["INPUT", "TEXTAREA"].includes(event.target.tagName);
      if (event.key === "Escape") {
        setOpened(null);
        setSelected([]);
        setChanging(false);
      } else if (event.key === "p" && !typing && selected[0]) {
        setOpened({ row: selected[0], part: "send" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  if (model.askWants || changing) {
    return <Arrival model={model} actions={actions} />;
  }

  const shown = model.rows.filter((row) =>
    row.name.toLowerCase().includes(find.trim().toLowerCase()),
  );
  const needing = shown.filter((row) => row.needsYou);
  const resting = shown.filter((row) => !row.needsYou);
  const draw = (row: ProjectRow) => (
    <Row
      key={row.id}
      row={row}
      opened={opened}
      selected={selected.includes(row.id)}
      onOpen={setOpened}
      onSelect={() =>
        setSelected((current) =>
          current.includes(row.id)
            ? current.filter((id) => id !== row.id)
            : [...current, row.id],
        )
      }
      actions={actions}
    />
  );

  return (
    <>
      <div className={styles["header"]}>
        <div>
          <h1 className={styles["title"]}>Projects</h1>
          <p className={styles["readout"]}>
            {model.readout.map((item) => (
              <span
                key={item.text}
                className={styles["mono"]}
                data-tone={item.tone === "yours" ? "yours" : undefined}
              >
                {item.text}
              </span>
            ))}
          </p>
        </div>
        <div className={styles["tools"]}>
          <label className={styles["search"]}>
            <input
              type="search"
              placeholder="Find a project"
              aria-label="Find a project"
              value={find}
              onChange={(event) => setFind(event.target.value)}
            />
          </label>
          <Link href="/app/import" className={styles["plain"]}>
            + New project
          </Link>
        </div>
      </div>

      <div className={styles["table"]} role="table" aria-label="Your projects">
        <div className={styles["columns"]} role="row">
          {[
            "Project",
            "Shared",
            "Opens, last 12 weeks",
            "People",
            "Fits",
            "Next",
          ].map((label) => (
            <span key={label} role="columnheader">
              {label}
            </span>
          ))}
        </div>
        {needing.length > 0 ? (
          <div className={styles["plate"]} role="rowgroup">
            {needing.map(draw)}
          </div>
        ) : null}
        {resting.map(draw)}
      </div>

      {shown.length === 0 ? (
        <div className={styles["states"]}>
          <p className={styles["statement"]}>
            {model.rows.length === 0
              ? "Nothing here yet."
              : "No project by that name."}
          </p>
          {model.rows.length === 0 ? (
            <div className={styles["actions"]}>
              <Link href="/app/import" className={styles["primary"]}>
                Connect GitHub
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className={styles["readout"]} style={{ padding: "32px 8px 0" }}>
        <span className={styles["mono"]}>
          {model.sentence.toLowerCase() || "you haven’t said what you’re after"}
        </span>
        <button
          type="button"
          className={styles["textMove"]}
          onClick={() => setChanging(true)}
        >
          Change
        </button>
      </p>

      {selected.length > 0 ? (
        <div
          className={styles["capsule"]}
          role="toolbar"
          aria-label="Selected projects"
        >
          <span>
            <span className={styles["mono"]} style={{ color: "inherit" }}>
              {selected.length}
            </span>
            selected
          </span>
          <button
            type="button"
            data-primary
            onClick={() =>
              selected[0] && setOpened({ row: selected[0], part: "send" })
            }
          >
            Send to someone
            <Key>p</Key>
          </button>
          <button type="button" onClick={() => setSelected([])}>
            Clear
            <Key>esc</Key>
          </button>
        </div>
      ) : null}
    </>
  );
}
