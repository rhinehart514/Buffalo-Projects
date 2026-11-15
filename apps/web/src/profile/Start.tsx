"use client";

import { AnimatePresence, m } from "motion/react";
import { useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { useId, useRef, useState, type FormEvent } from "react";

import styles from "./Instrument.module.css";
import { DAY, KIND_WORD } from "./listsModel";
import { FLOAT, Icon, Move, useSay } from "./parts";
import start from "./Start.module.css";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { ClientRequestError } from "@/lib/http/clientRequest";
import { WANT_WORDS, type WantKind } from "@/wants/contracts";

/**
 * Where a Profile starts for someone with nothing on it yet. It asks what they
 * are after first, then only the one thing that answer needs: their resume
 * for a job, their shop for clients, their idea for anything they want to
 * make. What fits shows underneath as soon as there is something to fit.
 */

const ORDER: readonly WantKind[] = [
  "job",
  "internship",
  "clients",
  "collaborator",
  "money",
  "users",
  "skill",
];

/** What answering each one gets them, in a line. */
const GETS: Record<WantKind, string> = {
  job: "Roles in Buffalo that fit what you’ve done",
  internship: "Internships open now, and the ones that fit you",
  clients: "Ways to sell to the county, UB and the state, and markets",
  collaborator: "Build nights and people making things",
  money: "Grants, pitch nights and ways in",
  users: "Places to show it to people",
  skill: "Classes, workshops and free ways in",
};

type Step = "past" | "shop" | "idea";

/** The one thing each answer needs next. */
function stepFor(want: WantKind): Step {
  return want === "job" || want === "internship"
    ? "past"
    : want === "clients" || want === "users"
      ? "shop"
      : "idea";
}

const PROBLEM = "That didn’t save. Try again.";

function failureText(failure: Error): string {
  return failure instanceof ClientRequestError ? failure.message : PROBLEM;
}

/** Paste a resume, or a few lines about the work they've done. */
function PastStep({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const say = useSay();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const noteId = useId();
  const kept = model.background;

  async function keep(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      // Pressed with nothing to read: say what it needs, where to type it.
      setEmpty(true);
      field.current?.focus();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await actions.saveBackground({ text });
      setText("");
      say({ text: "Kept. Only you can see it." });
    } catch (failure) {
      setProblem(
        failureText(failure instanceof Error ? failure : new Error(PROBLEM)),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles["block"]} onSubmit={(event) => void keep(event)}>
      {kept.roles.length > 0 ? (
        <ol className={start["roles"]} aria-label="What you’ve done">
          {kept.roles.map((role) => (
            <li key={`${role.title}\n${role.when ?? ""}`}>
              <span>{role.title}</span>
              <span className={start["quiet"]}>
                {[role.at, role.when].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {kept.roles.length > 0 ? (
        <div className={styles["choices"]}>
          <button
            type="button"
            className={`${styles["choice"]} ${start["choice"]}`}
            aria-pressed={kept.shown}
            onClick={() => {
              void actions.saveBackground({ shown: !kept.shown }).then(
                () =>
                  say({
                    text: kept.shown
                      ? "Your page no longer shows these."
                      : "Your page shows these roles. Never the rest of what you pasted.",
                  }),
                () => say({ text: PROBLEM, keep: true }),
              );
            }}
          >
            <span>Show these roles on your page</span>
            <span className={start["gets"]}>
              {kept.shown ? "Shown" : "Only you see them"}
            </span>
          </button>
        </div>
      ) : null}
      <label className={styles["well"]}>
        <span className={styles["mono"]}>
          {kept.saidAt
            ? "paste it again to replace it"
            : "your resume, or a few lines about work you’ve done"}
        </span>
        <textarea
          ref={field}
          rows={kept.saidAt ? 3 : 7}
          maxLength={20_000}
          placeholder={
            "Office Assistant, Example Company\nJan 2019 – Oct 2026\nAnswered phones and kept the schedule"
          }
          aria-describedby={noteId}
          aria-invalid={empty}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setEmpty(false);
          }}
        />
      </label>
      {problem ? (
        <p id={noteId} className={styles["note"]} role="alert" data-tone="bad">
          {problem}
        </p>
      ) : empty ? (
        <p id={noteId} className={styles["note"]} data-tone="bad">
          Paste your resume, or a few lines about work you’ve done, then press
          the button.
        </p>
      ) : (
        <p id={noteId} className={styles["note"]}>
          Email, phone, address and links are left out. Only you see this.
        </p>
      )}
      <div className={styles["actions"]}>
        <Move type="submit" working={busy ? "Reading" : undefined}>
          {kept.saidAt ? "Replace" : "Find what fits"}
        </Move>
      </div>
    </form>
  );
}

/** Name the thing: a shop, a service, an idea. An address is optional. */
function NamedStep({
  actions,
  step,
}: {
  actions: ProfileActions;
  step: "shop" | "idea";
}) {
  const say = useSay();
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const shop = step === "shop";
  const router = useRouter();

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const added = await actions.addNamed({
        name: name.trim(),
        line: line.trim() || undefined,
        address: address.trim() || undefined,
      });
      say({
        text: added.existing
          ? `${added.name} is already yours.`
          : `${added.name} added. Only you can see it.`,
      });
      // What it could go to is the point: show that next, not an empty table.
      router.push("/app");
    } catch (failure) {
      setProblem(
        failureText(failure instanceof Error ? failure : new Error(PROBLEM)),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles["block"]} onSubmit={(event) => void add(event)}>
      <label className={styles["well"]}>
        <span className={styles["mono"]}>
          {shop ? "what it’s called" : "what you want to make, in a few words"}
        </span>
        <input
          required
          maxLength={120}
          autoComplete="off"
          placeholder={shop ? "West Side Screen Print" : "Campus Plate"}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={styles["well"]}>
        <span className={styles["mono"]}>
          {shop ? "what you sell, in a line" : "what it does, in a line"}
        </span>
        <input
          maxLength={500}
          autoComplete="off"
          placeholder={
            shop
              ? "Shirts and totes for teams, shops and events"
              : "Leftover dining-hall food, shared before it’s thrown out"
          }
          value={line}
          onChange={(event) => setLine(event.target.value)}
        />
      </label>
      {shop ? (
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            where people find it, if anywhere
          </span>
          <input
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={500}
            autoComplete="off"
            placeholder="etsy.com/shop/yourshop"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        </label>
      ) : null}
      {problem ? (
        <p className={styles["note"]} role="alert" data-tone="bad">
          {problem}
        </p>
      ) : (
        <p className={styles["note"]}>
          Nobody else sees it until you send it or share it.
        </p>
      )}
      <div className={styles["actions"]}>
        <Move
          type="submit"
          working={busy ? "Adding" : undefined}
          disabled={!name.trim()}
        >
          Add it
        </Move>
        <Link href="/app/import" className={styles["quiet"]}>
          <Icon name="plus" />
          From GitHub
        </Link>
      </div>
    </form>
  );
}

/** One call as a dated line: what, who and where, and where it stands. */
export function CallLine({ call }: { call: CallRow }) {
  const when = call.closes
    ? DAY.format(new Date(`${call.closes}T17:00:00Z`))
    : null;
  const from = call.kind === "event" ? call.from.split(" · ")[0] : call.from;
  return (
    <li>
      <Link
        href={call.href}
        className={start["call"]}
        {...(call.external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        <span className={start["when"]}>{when ?? KIND_WORD[call.kind]}</span>
        <span className={start["what"]}>
          <span>{call.name}</span>
          <span className={start["quiet"]}>
            {[from, call.place].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className={start["state"]} data-tone={call.state.tone}>
          {call.score
            ? `${call.score.met} of ${call.score.of}`
            : call.state.word}
        </span>
      </Link>
    </li>
  );
}

export function Start({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const say = useSay();
  const first = model.wants.wants[0] ?? null;
  const [want, setWant] = useState<WantKind | null>(first);
  // Someone who already made something can say so straight away.
  const [adding, setAdding] = useState(false);
  const step = adding ? "shop" : want ? stepFor(want) : null;
  const calls = model.calls.slice(0, 6);

  function choose(next: WantKind) {
    setAdding(false);
    setWant(next);
    const rest = model.wants.wants.filter((item) => item !== next);
    void actions
      .saveWants({ wants: [next, ...rest], terms: model.wants.terms })
      .catch(() =>
        say({
          text: "Couldn’t save what you’re after. Nothing changed.",
          keep: true,
        }),
      );
  }

  return (
    <div className={`${styles["column"]} ${start["start"]}`}>
      <div className={styles["block"]}>
        <h1 className={styles["display"]}>What are you after?</h1>
        <ul className={styles["choices"]}>
          {ORDER.map((kind) => (
            <li key={kind}>
              <button
                type="button"
                className={`${styles["choice"]} ${start["choice"]}`}
                aria-pressed={want === kind}
                onClick={() => choose(kind)}
              >
                <span>{WANT_WORDS[kind].choice}</span>
                <span className={start["gets"]}>{GETS[kind]}</span>
              </button>
            </li>
          ))}
        </ul>
        {adding ? null : (
          <Move tone="quiet" onClick={() => setAdding(true)}>
            <Icon name="plus" />
            Add something you’ve made
          </Move>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {step ? (
          <m.section key={step} aria-label="What it needs" {...FLOAT}>
            {step === "past" ? (
              <PastStep model={model} actions={actions} />
            ) : (
              <NamedStep actions={actions} step={step} />
            )}
          </m.section>
        ) : null}
      </AnimatePresence>

      {want && calls.length > 0 ? (
        <section className={styles["block"]} aria-label="What fits">
          <h2 className={start["head"]}>
            {model.background.saidAt || step !== "past"
              ? "Open to you now"
              : "Coming up in Buffalo"}
          </h2>
          <ol className={start["calls"]}>
            {calls.map((call) => (
              <CallLine key={call.id} call={call} />
            ))}
          </ol>
          <Link href="/app" className={styles["quiet"]}>
            See all {model.calls.length}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
