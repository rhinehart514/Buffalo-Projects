"use client";

import { useEffect, useRef, useState } from "react";

import { AgreementPanel } from "./AgreementPanel";
import styles from "./Instrument.module.css";
import { Lines } from "./Lines";
import list from "./Lists.module.css";
import { personLinks, type PersonLink } from "./listsModel";
import { Reply } from "./Reply";
import { SendPick } from "./SendPick";
import type { PersonModel, ProjectRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";

/**
 * One project's link to one person, and what it has seen: sent, opened,
 * opened again, what they said. Sending it to someone else and taking it back
 * sit quietly beside its name.
 */
function LinkHistory({
  link,
  row,
  onSendElse,
  actions,
}: {
  link: PersonLink;
  row: ProjectRow | undefined;
  onSendElse: (row: ProjectRow) => void;
  actions: ProfileActions;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <section className={list["link"]} aria-label={link.project}>
      <header className={list["linkHead"]}>
        <Thumb
          name={link.project}
          picture={row?.picture ?? null}
          mark={row?.icon ?? null}
          size="cover"
        />
        <h3>{link.project}</h3>
        <span className={list["linkMoves"]}>
          {row ? (
            <button
              type="button"
              className={styles["quiet"]}
              data-size="small"
              onClick={() => onSendElse(row)}
            >
              Send to someone else
            </button>
          ) : null}
          {link.takeBack ? (
            <ConfirmButton
              label="Take back"
              confirm="Take back the link"
              keep="Keep it"
              busy={busy}
              onConfirm={() => {
                const id = link.takeBack;
                if (!id) {
                  return;
                }
                setBusy(true);
                actions
                  .takeBack(id)
                  .then(
                    () =>
                      say({
                        text: "Link closed. They can no longer open it.",
                        irreversible: true,
                      }),
                    () =>
                      say({
                        text: "Couldn’t take the link back. It still opens.",
                        keep: true,
                        irreversible: true,
                      }),
                  )
                  .finally(() => setBusy(false));
              }}
            />
          ) : null}
        </span>
      </header>
      {link.steps.length > 0 ? (
        <ol className={list["steps"]}>
          {link.steps.map((step, index) => (
            <li key={`${step.what}-${index}`}>
              <span className={list["stepWhen"]}>{step.when}</span>
              <span className={list["stepWhat"]}>
                {step.what}
                {step.quote ? (
                  <q className={list["stepQuote"]}>{step.quote}</q>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

/**
 * Everything between you and one person. One thing to do leads: their
 * question when they asked one, else their link again while they haven't
 * opened it. Under it, each project they were sent with its own history, and
 * last, quietly, sending them something more or writing an agreement.
 * Looking at it is what marks their news as seen.
 */
export function PersonDetail({
  person,
  model,
  actions,
}: {
  person: PersonModel;
  model: TableModel;
  actions: ProfileActions;
}) {
  const [agreeing, setAgreeing] = useState(false);
  const [sending, setSending] = useState<{
    rows: readonly ProjectRow[];
    to?: string;
  } | null>(null);
  const [copying, setCopying] = useState(false);
  const unseen = person.unseen.join(" ");
  const { seen } = actions;
  // Said once per exchange, however often the effect runs.
  const looked = useRef(new Set<string>());
  useEffect(() => {
    const fresh = unseen
      .split(" ")
      .filter((id) => id && !looked.current.has(id));
    if (fresh.length > 0) {
      for (const id of fresh) {
        looked.current.add(id);
      }
      seen(fresh);
    }
  }, [seen, unseen]);

  const links = personLinks(person, model.rows, model.away);
  const shareIds = new Set(links.map((link) => link.exchangeId));
  // What isn't a project sent to them (an agreement, an answered question)
  // keeps its own lines.
  const others = person.lines
    .filter((line) => !shareIds.has(line.id))
    .map((line) => ({
      ...line,
      detail: line.detail?.replace(`${person.name} · `, ""),
    }));
  const first = person.name.split(" ")[0] ?? person.name;
  const own = model.rows.filter((row) => row.projectId && !row.owner);
  const has = new Set(links.filter((link) => link.live).map((l) => l.project));
  const more = own.filter((row) => !has.has(row.name));
  const unopened = links.find(
    (link) => link.live && link.opens === 0 && link.linkFor,
  );
  const rowOf = (name: string) => own.find((row) => row.name === name);

  function copyAgain(link: PersonLink) {
    const id = link.linkFor;
    if (!id) {
      return;
    }
    setCopying(true);
    actions
      .link(id)
      .then((url) => navigator.clipboard.writeText(url))
      .then(
        () =>
          say({
            text: `Copied. Paste it to ${first} wherever you talk.`,
            irreversible: true,
          }),
        () =>
          say({
            text: `Couldn’t copy the link to ${link.project}. Try again.`,
            keep: true,
            irreversible: true,
          }),
      )
      .finally(() => setCopying(false));
  }

  return (
    <div className={list["person"]}>
      {person.question ? (
        <div className={list["ask"]}>
          <span className={list["askWho"]}>
            {first} asks
            {person.askedAbout ? ` about ${person.askedAbout}` : ""}
          </span>
          <p className={list["askText"]}>
            {person.question.question.replace(`${person.name} asks: `, "")}
          </p>
          <Reply
            key={person.question.id}
            question={person.question}
            onAnswer={actions.answer}
          />
        </div>
      ) : unopened ? (
        <div className={list["ask"]}>
          <p className={list["askText"]}>
            {first} hasn’t opened {unopened.project} yet.
          </p>
          <p className={list["askSub"]}>
            The link still works. Send it again wherever you talk.
          </p>
          <div>
            <Button
              variant="move"
              onClick={() => copyAgain(unopened)}
              working={copying ? "Copying" : undefined}
            >
              <Icon name="link" />
              Copy their link again
            </Button>
          </div>
        </div>
      ) : null}

      {links.map((link) => (
        <LinkHistory
          key={link.exchangeId}
          link={link}
          row={rowOf(link.project)}
          actions={actions}
          onSendElse={(row) => setSending({ rows: [row] })}
        />
      ))}

      {others.length > 0 ? (
        <div className={styles["linesInset"]}>
          <Lines
            lines={others}
            actions={actions}
            label={`Between you and ${person.name}`}
          />
        </div>
      ) : null}

      <div className={list["personMoves"]}>
        {more.length > 0 ? (
          <Button
            variant="move-quiet"
            onClick={() => setSending({ rows: more, to: person.name })}
          >
            <Icon name="plus" />
            Send {first} a project
          </Button>
        ) : null}
        <Button variant="move-quiet" onClick={() => setAgreeing(true)}>
          <Icon name="plus" />
          Write an agreement
        </Button>
      </div>

      {sending ? (
        <SendPick
          rows={sending.rows}
          to={sending.to}
          known={model.people}
          actions={actions}
          onClose={() => setSending(null)}
        />
      ) : null}
      {agreeing ? (
        <AgreementPanel
          to={person.name}
          projects={model.projects}
          actions={actions}
          onClose={() => setAgreeing(false)}
        />
      ) : null}
    </div>
  );
}
