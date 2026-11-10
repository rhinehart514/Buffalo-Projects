"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import styles from "./Instrument.module.css";
import { Bars, Check, Face, Icon, Key, Move, Reply, Thumb } from "./parts";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import type { PersonRef, ProjectRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { WANT_WORDS, wantKindSchema, type WantKind } from "@/wants/contracts";

type Opened = {
  readonly row: string;
  readonly part: "sharing" | "reply" | "send";
} | null;

const FACES_SHOWN = 2;

export function projectPath(row: ProjectRow): string {
  return `/app/project/${row.id}`;
}

function typingIn(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (["INPUT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable)
  );
}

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
              it reads your repositories · nothing is public until you say so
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
                    <Check state={on ? "on" : "off"} />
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
          <Move
            hint="↵"
            working={busy ? "Starting" : undefined}
            disabled={chosen.length === 0}
            onClick={() => {
              setBusy(true);
              void actions
                .saveWants({ wants: [...chosen], terms: model.wants.terms })
                .finally(() => setBusy(false));
            }}
          >
            Start
          </Move>
          <span className={styles["mono"]}>
            then you can leave · it tells you when something opens
          </span>
        </div>
      </div>
    </div>
  );
}

function Row({
  row,
  opened,
  selected,
  onOpen,
  onSelect,
  actions,
  you,
}: {
  you: PersonRef;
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
  const [fit] = row.fits;
  const more = row.people.length - FACES_SHOWN;
  return (
    <div className={styles["row"]} role="row" data-open={mine !== null}>
      <div className={styles["selectCell"]} role="cell">
        {row.projectId ? (
          <button
            type="button"
            className={styles["checkHit"]}
            role="checkbox"
            aria-checked={selected}
            aria-label={`Select ${row.name}`}
            onClick={onSelect}
          >
            <Check state={selected ? "on" : "off"} />
          </button>
        ) : null}
      </div>
      <div className={styles["project"]} role="rowheader">
        <Thumb name={row.name} picture={row.picture} mark={row.icon} />
        {row.projectId ? (
          <Link href={projectPath(row)} className={styles["name"]}>
            {row.name}
          </Link>
        ) : (
          <span className={styles["name"]}>{row.name}</span>
        )}
      </div>
      <div className={styles["sharedCell"]} role="cell">
        {row.projectId && row.sharing.level ? (
          <>
            <button
              type="button"
              className={styles["cell"]}
              aria-haspopup="menu"
              aria-expanded={mine === "sharing"}
              aria-label={`Sharing for ${row.name}: ${row.sharing.word}`}
              onClick={() => toggle("sharing")}
            >
              {row.sharing.level === "team" ? (
                <Icon name="lock" size={13} />
              ) : null}
              <span className={styles["word"]} data-tone={row.sharing.tone}>
                {row.sharing.word}
              </span>
              {mine === "sharing" ? (
                <span className={styles["chevron"]}>
                  <Icon name="chevronDown" size={14} />
                </span>
              ) : null}
            </button>
            {mine === "sharing" ? (
              <SharingMenu
                row={row}
                actions={actions}
                you={you}
                onClose={() => onOpen(null)}
              />
            ) : null}
          </>
        ) : null}
      </div>
      <div className={styles["opensCell"]} role="cell">
        <Bars
          weeks={row.opens}
          label={`${row.opensTotal} opens in twelve weeks`}
        />
      </div>
      <div className={styles["peopleCell"]} role="cell">
        {row.people.length > 0 ? (
          <Link
            href="/app/people"
            className={styles["faces"]}
            aria-label={`${row.people.length} people`}
          >
            {row.people.slice(0, FACES_SHOWN).map((person) => (
              <Face key={person.name} person={person} />
            ))}
            {more > 0 ? <span className={styles["mono"]}>+{more}</span> : null}
          </Link>
        ) : (
          <span className={styles["faint"]}>—</span>
        )}
      </div>
      <div className={styles["fitsCell"]} role="cell">
        {fit ? (
          <Link
            href={fit.href}
            className={styles["fit"]}
            title={`${fit.name} · ${fit.from}`}
          >
            <Thumb name={fit.from} size="cover" />
            <span>{fit.name}</span>
            {fit.score ? (
              <span className={styles["mono"]} style={{ flex: "none" }}>
                {fit.score.met} of {fit.score.of}
              </span>
            ) : row.fits.length > 1 ? (
              <span className={styles["mono"]} style={{ flex: "none" }}>
                +{row.fits.length - 1}
              </span>
            ) : null}
          </Link>
        ) : (
          <span className={styles["faint"]}>
            {row.sharing.level && row.sharing.level !== "private"
              ? "Not matched"
              : "—"}
          </span>
        )}
      </div>
      <div className={styles["next"]} role="cell">
        {row.next.question ? (
          <>
            <button
              type="button"
              className={styles["nextText"]}
              aria-expanded={mine === "reply"}
              onClick={() => toggle("reply")}
            >
              {row.next.text}
            </button>
            {row.next.meta ? (
              <span className={styles["mono"]}>
                {row.next.meta.toLowerCase()}
              </span>
            ) : null}
            <Key>↵</Key>
          </>
        ) : row.next.href ? (
          <>
            <Link href={row.next.href} className={styles["nextText"]}>
              {row.next.text}
            </Link>
            {row.next.meta ? (
              <span className={styles["mono"]}>
                {row.next.meta.toLowerCase()}
              </span>
            ) : null}
          </>
        ) : row.next.text === "Send it to someone" ? (
          <button
            type="button"
            className={styles["nextText"]}
            aria-expanded={mine === "send"}
            onClick={() => toggle("send")}
          >
            {row.next.text}
          </button>
        ) : row.next.text ? (
          <>
            <span className={styles["nextText"]} data-tone={row.next.tone}>
              {row.next.text}
            </span>
            {row.next.meta ? (
              <span className={styles["mono"]}>
                {row.next.meta.toLowerCase()}
              </span>
            ) : null}
          </>
        ) : null}
      </div>
      {mine === "reply" && row.next.question ? (
        <div className={styles["panel"]} role="dialog" aria-label="Answer">
          <p className={styles["statement"]}>{row.next.text}</p>
          <Reply
            key={row.next.question.id}
            question={row.next.question}
            onAnswer={async (question, answer, note) => {
              await actions.answer(question, answer, note);
              onOpen(null);
            }}
          />
        </div>
      ) : null}
      {mine === "send" ? (
        <SendPanel
          rows={[row]}
          actions={actions}
          onClose={() => onOpen(null)}
        />
      ) : null}
    </div>
  );
}

/**
 * Projects: the table at the centre of the profile. A row is something you
 * made, shown as its own picture. Reading across: how far you have let it
 * out, how often it was opened, who it reached, what it fits, and the one
 * thing it needs. A row you select lifts onto the plate, and the dark capsule
 * arrives with what can be done to it.
 */
export function ProjectsScreen({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<Opened>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [sending, setSending] = useState(false);
  const [find, setFind] = useState("");
  const [changing, setChanging] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const needle = find.trim().toLowerCase();
  const shown = model.rows.filter(
    (row) =>
      !needle ||
      [
        row.name,
        ...row.people.map((person) => person.name),
        ...row.fits.flatMap((fit) => [fit.name, fit.from]),
      ].some((text) => text.toLowerCase().includes(needle)),
  );
  const pickable = shown.filter((row) => row.projectId);
  const picked = pickable.filter((row) => selected.includes(row.id));
  const clear = () => {
    setSelected([]);
    setSending(false);
    setCopied(null);
  };

  async function toAll(level: "team" | "private", verb: string) {
    setWorking(verb);
    try {
      for (const row of picked) {
        if (row.projectId) {
          await actions.share(row.projectId, level, row.sharing.named);
        }
      }
      clear();
    } finally {
      setWorking(null);
    }
  }

  async function copyLinks() {
    setWorking("Copying");
    try {
      const links: string[] = [];
      for (const row of picked) {
        links.push(await actions.copyLink(row));
      }
      const text = links.join("\n");
      await navigator.clipboard.writeText(text).catch(() => undefined);
      setCopied(text);
    } finally {
      setWorking(null);
    }
  }

  // The key handler is bound once; it reaches this render's values through here.
  const keys = useRef({ picked, toAll, copyLinks, clear });
  useEffect(() => {
    keys.current = { picked, toAll, copyLinks, clear };
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
        return;
      }
      if (event.key === "Escape") {
        setOpened(null);
        keys.current.clear();
        setChanging(false);
        return;
      }
      if (typingIn(event.target) || event.metaKey || event.ctrlKey) {
        return;
      }
      const any = keys.current.picked.length > 0;
      if (event.key === "n" && !any) {
        router.push("/app/import");
      } else if (any && event.key === "c") {
        void keys.current.copyLinks();
      } else if (any && event.key === "p") {
        setSending(true);
      } else if (any && event.key === "x") {
        void keys.current.toAll("private", "Making private");
      } else if (any && event.key === "Enter") {
        event.preventDefault();
        void keys.current.toAll("team", "Sharing");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  if (model.askWants || changing) {
    return <Arrival model={model} actions={actions} />;
  }

  // Selected rows that sit together share one plate.
  const groups: { lifted: boolean; rows: ProjectRow[] }[] = [];
  for (const row of shown) {
    const lifted = selected.includes(row.id);
    const last = groups.at(-1);
    if (last && last.lifted === lifted && lifted) {
      last.rows.push(row);
    } else {
      groups.push({ lifted, rows: [row] });
    }
  }
  const lastLifted = [...groups].reverse().find((group) => group.lifted);
  const draw = (row: ProjectRow) => (
    <Row
      key={row.id}
      row={row}
      opened={opened}
      selected={selected.includes(row.id)}
      onOpen={setOpened}
      onSelect={() => {
        setCopied(null);
        setSelected((current) =>
          current.includes(row.id)
            ? current.filter((id) => id !== row.id)
            : [...current, row.id],
        );
      }}
      actions={actions}
      you={model.you}
    />
  );
  const all =
    pickable.length > 0 && picked.length === pickable.length
      ? "on"
      : picked.length > 0
        ? "some"
        : "off";

  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <h1 className={styles["title"]}>Projects</h1>
          <p className={styles["readout"]}>
            {model.readout.map((item, index) => (
              <span key={item.text} style={{ display: "contents" }}>
                {index > 0 ? <span aria-hidden>·</span> : null}
                <span data-tone={item.tone === "yours" ? "yours" : undefined}>
                  {item.text}
                </span>
              </span>
            ))}
          </p>
        </div>
        <div className={styles["tools"]}>
          <label className={styles["search"]}>
            <Icon name="search" />
            <input
              ref={search}
              type="search"
              placeholder="Find a project, person or opportunity"
              aria-label="Find a project, person or opportunity"
              value={find}
              onChange={(event) => setFind(event.target.value)}
            />
            <Key on="sunk">⌘K</Key>
          </label>
          <Link
            href="/app/import"
            className={`${styles["quiet"]} ${styles["newProject"]}`}
          >
            <Icon name="plus" />
            New project
            <Key>n</Key>
          </Link>
        </div>
      </div>

      <div className={styles["table"]} role="table" aria-label="Your projects">
        <div className={styles["columns"]} role="row">
          <span role="columnheader" style={{ padding: 0 }}>
            <button
              type="button"
              className={styles["checkHit"]}
              role="checkbox"
              aria-checked={
                all === "on" ? true : all === "some" ? "mixed" : false
              }
              aria-label="Select every project"
              onClick={() =>
                all === "off"
                  ? setSelected(pickable.map((row) => row.id))
                  : clear()
              }
            >
              <Check state={all} />
            </button>
          </span>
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
        {groups.map((group) =>
          group.lifted ? (
            <div
              key={group.rows[0]?.id}
              className={styles["plate"]}
              role="rowgroup"
            >
              {group.rows.map(draw)}
              {group === lastLifted && sending ? (
                <SendPanel
                  rows={picked}
                  actions={actions}
                  onClose={() => setSending(false)}
                />
              ) : group === lastLifted ? (
                <div
                  className={styles["capsule"]}
                  role="toolbar"
                  aria-label="Selected projects"
                >
                  <span>
                    <b>{picked.length}</b> selected
                  </span>
                  <button
                    type="button"
                    disabled={working !== null}
                    onClick={() => void copyLinks()}
                  >
                    {copied
                      ? "Copied"
                      : working === "Copying"
                        ? "Copying"
                        : picked.length > 1
                          ? "Copy links"
                          : "Copy link"}
                    <Key on="dark">c</Key>
                  </button>
                  <button type="button" onClick={() => setSending(true)}>
                    Send to someone
                    <Key on="dark">p</Key>
                  </button>
                  <button
                    type="button"
                    data-primary="true"
                    disabled={working !== null}
                    onClick={() => void toAll("team", "Sharing")}
                  >
                    {working === "Sharing" ? "Sharing" : "Share with team"}
                    <Key on="blue">↵</Key>
                  </button>
                  <button
                    type="button"
                    disabled={working !== null}
                    onClick={() => void toAll("private", "Making private")}
                  >
                    Make private
                    <Key on="dark">x</Key>
                  </button>
                  <button
                    type="button"
                    className={styles["escOnly"]}
                    aria-label="Clear the selection"
                    onClick={clear}
                  >
                    <Key on="dark">esc</Key>
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            group.rows.map(draw)
          ),
        )}
      </div>

      {shown.length === 0 ? (
        <div className={styles["states"]}>
          <p className={styles["statement"]}>
            {model.rows.length === 0
              ? "Nothing here yet."
              : "Nothing by that name."}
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

      <p className={styles["footnote"]}>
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
    </>
  );
}
