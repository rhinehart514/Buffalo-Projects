"use client";

import { m } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  draftAgreement,
  NO_FIELDS,
  type AgreementFields,
} from "./agreementModel";
import styles from "./Instrument.module.css";
import {
  ChipSelect,
  FLOAT,
  Icon,
  Key,
  Move,
  useReturnFocus,
  useSay,
} from "./parts";
import type { TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/** A list in a sentence: "a, b and c". */
function list(words: readonly string[]): string {
  return words.length <= 1
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/**
 * Write an agreement with one person. Typed here, it opens already sent and
 * ends in a link: Buffalo Projects sends nothing, so the link is on the
 * clipboard and the next thing the person does is paste it wherever they
 * already talk to them. It records what you both agree and generates no
 * contract language.
 */
export function AgreementPanel({
  to,
  projects,
  actions,
  onClose,
}: {
  /** Who it is with. */
  to: string;
  projects: TableModel["projects"];
  actions: ProfileActions;
  onClose: () => void;
}) {
  const say = useSay();
  const panel = useRef<HTMLDivElement>(null);
  useReturnFocus(panel);
  const field = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState<AgreementFields>(NO_FIELDS);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const draft = useMemo(() => draftAgreement(to, fields), [to, fields]);
  const { open, contents } = draft;
  const goods = fields.for === "goods";

  useEffect(() => {
    field.current?.focus();
  }, []);

  const set =
    (name: keyof AgreementFields) => (event: { target: { value: string } }) =>
      setFields((current) => ({ ...current, [name]: event.target.value }));

  async function submit() {
    if (!open || busy) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const url = await actions.agree(open);
      setLink(url);
      await navigator.clipboard.writeText(url).then(
        () => {
          setCopied(true);
          say({ text: `Copied. Paste it to ${to}.` });
        },
        () => setCopied(false),
      );
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (link) {
    return (
      <m.div
        ref={panel}
        className={styles["panel"]}
        role="dialog"
        aria-label={`Agreement with ${to}`}
        onKeyDown={(event) => event.key === "Escape" && onClose()}
        {...FLOAT}
      >
        <p className={styles["lead"]}>
          {copied ? "The link is copied. " : ""}
          Paste it to {to} wherever you talk. They sign on it with no account,
          and you’ll see here when they do.
        </p>
        <span className={styles["well"]}>
          <textarea
            readOnly
            rows={2}
            value={link}
            aria-label="Link to sign"
            className={styles["linkField"]}
            onFocus={(event) => event.currentTarget.select()}
          />
        </span>
        <div className={styles["actions"]}>
          <Move hint="↵" onClick={onClose} autoFocus>
            Done
          </Move>
          <button
            type="button"
            className={styles["quiet"]}
            onClick={() => {
              void navigator.clipboard.writeText(link).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            <Icon name="link" />
            Copy again
          </button>
        </div>
      </m.div>
    );
  }

  return (
    <m.div
      ref={panel}
      className={styles["panel"]}
      role="dialog"
      aria-label={`Agreement with ${to}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onClose();
        } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          void submit();
        }
      }}
      {...FLOAT}
    >
      <form
        className={styles["formContents"]}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <ChipSelect
          aria-label="What it is for"
          value={fields.for}
          onChange={(event) =>
            setFields((current) => ({
              ...current,
              for: event.target.value === "goods" ? "goods" : "work",
            }))
          }
        >
          <option value="work">Work you do for them</option>
          <option value="goods">Things they’re buying from you</option>
        </ChipSelect>
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            {goods
              ? "what they’re buying, in a sentence"
              : "the work, in a sentence"}
          </span>
          <input
            ref={field}
            required
            maxLength={300}
            autoComplete="off"
            value={fields.work}
            onChange={set("work")}
          />
        </label>
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            {goods
              ? "each item, how many, and its amount, one per line"
              : "each service and its amount, one per line"}
          </span>
          <textarea
            required
            rows={3}
            placeholder={
              goods
                ? "60 printed totes $540\nScreens and setup 80"
                : "Booking page $1,200\nTwo training sessions 300"
            }
            aria-invalid={draft.problem !== null}
            value={fields.services}
            onChange={set("services")}
          />
        </label>
        {draft.problem ? (
          <span className={styles["mono"]} data-tone="bad" role="alert">
            {draft.problem}
          </span>
        ) : draft.total ? (
          <span className={styles["mono12"]}>{draft.total} in all</span>
        ) : null}
        <div className={styles["pair"]}>
          <label className={styles["well"]}>
            <span className={styles["mono"]}>pays within, days</span>
            <input
              type="number"
              min={1}
              max={120}
              disabled={fields.payBy !== ""}
              value={fields.days}
              onChange={set("days")}
            />
          </label>
          <label className={styles["well"]}>
            <span className={styles["mono"]}>or pays by</span>
            <input type="date" value={fields.payBy} onChange={set("payBy")} />
          </label>
        </div>
        {goods ? (
          <label className={styles["well"]}>
            <span className={styles["mono"]}>delivered by</span>
            <input
              type="date"
              value={fields.deliverBy}
              onChange={set("deliverBy")}
            />
          </label>
        ) : (
          <>
            <div className={styles["pair"]}>
              <label className={styles["well"]}>
                <span className={styles["mono"]}>rate, and how it is paid</span>
                <input
                  maxLength={200}
                  autoComplete="off"
                  placeholder="Fixed fee, by bank transfer"
                  value={fields.rate}
                  onChange={set("rate")}
                />
              </label>
              <label className={styles["well"]}>
                <span className={styles["mono"]}>list of finished work by</span>
                <input
                  type="date"
                  value={fields.submitBy}
                  onChange={set("submitBy")}
                />
              </label>
            </div>
            <label className={styles["well"]}>
              <span className={styles["mono"]}>your mailing address</span>
              <input
                maxLength={300}
                autoComplete="street-address"
                value={fields.address}
                onChange={set("address")}
              />
            </label>
          </>
        )}
        {projects.length > 0 ? (
          <ChipSelect
            aria-label="About one project"
            value={fields.projectId}
            onChange={set("projectId")}
          >
            <option value="">Not about a project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                About {project.name}
              </option>
            ))}
          </ChipSelect>
        ) : null}
        {contents ? (
          <div className={styles["contents"]}>
            {contents.stated.length > 0 ? (
              <span>
                <span className={styles["word"]} data-tone="good">
                  Stated
                </span>{" "}
                {list(contents.stated)}
              </span>
            ) : null}
            {contents.missing.length > 0 ? (
              <span>
                <span className={styles["word"]} data-tone="waiting">
                  Not stated
                </span>{" "}
                {list(contents.missing)}
              </span>
            ) : null}
            <span className={styles["mono"]}>
              The five terms New York’s Freelance Isn’t Free Act asks you to put
              in writing · records what you both agree, not legal advice
            </span>
          </div>
        ) : (
          <span className={styles["mono"]}>
            Records what you both agree, not legal advice
          </span>
        )}
        <div className={styles["actions"]}>
          <Move
            type="submit"
            hint="⌘↵"
            working={busy ? "Making the link" : undefined}
            disabled={open === null}
          >
            Copy their link
          </Move>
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
    </m.div>
  );
}
