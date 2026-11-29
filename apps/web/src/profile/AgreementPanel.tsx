"use client";

import { useMemo, useRef, useState } from "react";

import {
  draftAgreement,
  NO_FIELDS,
  type AgreementFields,
} from "./agreementModel";
import list from "./Lists.module.css";
import { Line } from "./OfferingComposer";
import type { TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

/** A list in a sentence: "a, b and c". */
function inWords(words: readonly string[]): string {
  return words.length <= 1
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/**
 * Write an agreement with one person, on a sheet over the page. It opens
 * already sent and ends in a link: Buffalo Projects sends nothing, so the
 * link is copied and the next thing the person does is paste it wherever they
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
  const field = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState<AgreementFields>(NO_FIELDS);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tried, setTried] = useState(false);
  const [copied, setCopied] = useState(false);
  const draft = useMemo(() => draftAgreement(to, fields), [to, fields]);
  const { open, contents } = draft;
  const goods = fields.for === "goods";
  const first = to.split(" ")[0] ?? to;

  const set =
    (name: keyof AgreementFields) => (event: { target: { value: string } }) =>
      setFields((current) => ({ ...current, [name]: event.target.value }));

  async function submit() {
    setTried(true);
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
          say({ text: `Copied. Paste it to ${first}.`, irreversible: true });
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
      <Sheet title={`Agreement with ${first}`} onClose={onClose}>
        <div className={sheet["composer"]}>
          <div className={sheet["body"]}>
            <Line label="Their link">
              <Input
                variant="surface"
                className={sheet["text"]}
                readOnly
                value={link}
                aria-label="Link to sign"
                onFocus={(event) => event.currentTarget.select()}
              />
            </Line>
            <p className={list["sheetNote"]}>
              {copied ? "It’s copied. " : ""}Paste it to {first} wherever you
              talk. They sign it with no account, and you’ll see here when they
              do.
            </p>
          </div>
          <div className={sheet["foot"]}>
            <p className={sheet["promise"]}>Nothing was sent for you.</p>
            <Button
              variant="move-quiet"
              onClick={() => {
                void navigator.clipboard.writeText(link).then(
                  () => setCopied(true),
                  () => setCopied(false),
                );
              }}
            >
              <Icon name="link" />
              Copy again
            </Button>
            <Button variant="move" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      </Sheet>
    );
  }

  const workMissing = tried && !fields.work.trim();
  return (
    <Sheet
      title={`Agreement with ${first}`}
      locked={busy}
      initialFocus={field}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className={sheet["body"]}>
          <Line label="What it’s for">
            <div
              className={sheet["offers"]}
              role="group"
              aria-label="What it’s for"
            >
              {(
                [
                  ["work", "Work you do for them"],
                  ["goods", "Things they’re buying from you"],
                ] as const
              ).map(([value, word]) => (
                <button
                  key={value}
                  type="button"
                  className={cn(sheet["chip"], list["pickChip"])}
                  aria-pressed={fields.for === value}
                  onClick={() =>
                    setFields((current) => ({ ...current, for: value }))
                  }
                >
                  {word}
                </button>
              ))}
            </div>
          </Line>
          <Line
            label={goods ? "What they’re buying" : "The work"}
            problem={workMissing ? "Say what it is in a sentence." : null}
          >
            <Input
              ref={field}
              variant="surface"
              className={sheet["text"]}
              maxLength={300}
              autoComplete="off"
              placeholder={
                goods ? "60 printed tote bags" : "A booking page for the shop"
              }
              value={fields.work}
              onChange={set("work")}
            />
          </Line>
          <Line
            label={
              goods
                ? "Each item, how many, and its amount"
                : "Each part and its amount"
            }
            aside={
              draft.total && !draft.problem ? (
                <span className={sheet["readBack"]}>{draft.total} in all</span>
              ) : null
            }
            problem={tried || fields.services ? draft.problem : null}
          >
            <textarea
              className={cn(sheet["text"], list["area"])}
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
          </Line>
          <div className={list["pair"]}>
            <Line label="Pays within, days">
              <Input
                variant="surface"
                className={sheet["text"]}
                type="number"
                min={1}
                max={120}
                disabled={fields.payBy !== ""}
                value={fields.days}
                onChange={set("days")}
              />
            </Line>
            <Line label="Or pays by">
              <Input
                variant="surface"
                className={sheet["text"]}
                type="date"
                value={fields.payBy}
                onChange={set("payBy")}
              />
            </Line>
          </div>
          {goods ? (
            <Line label="Delivered by">
              <Input
                variant="surface"
                className={sheet["text"]}
                type="date"
                value={fields.deliverBy}
                onChange={set("deliverBy")}
              />
            </Line>
          ) : (
            <>
              <div className={list["pair"]}>
                <Line label="Rate, and how it’s paid">
                  <Input
                    variant="surface"
                    className={sheet["text"]}
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Fixed fee, by bank transfer"
                    value={fields.rate}
                    onChange={set("rate")}
                  />
                </Line>
                <Line label="List of finished work by">
                  <Input
                    variant="surface"
                    className={sheet["text"]}
                    type="date"
                    value={fields.submitBy}
                    onChange={set("submitBy")}
                  />
                </Line>
              </div>
              <Line label="Your mailing address">
                <Input
                  variant="surface"
                  className={sheet["text"]}
                  maxLength={300}
                  autoComplete="street-address"
                  value={fields.address}
                  onChange={set("address")}
                />
              </Line>
            </>
          )}
          {projects.length > 0 ? (
            <Line label="About a project">
              <div
                className={sheet["offers"]}
                role="group"
                aria-label="About a project"
              >
                {[{ id: "", name: "Not about a project" }, ...projects].map(
                  (project) => (
                    <button
                      key={project.id || "none"}
                      type="button"
                      className={cn(sheet["chip"], list["pickChip"])}
                      aria-pressed={fields.projectId === project.id}
                      onClick={() =>
                        setFields((current) => ({
                          ...current,
                          projectId: project.id,
                        }))
                      }
                    >
                      {project.name}
                    </button>
                  ),
                )}
              </div>
            </Line>
          ) : null}
          {contents && fields.work.trim() && contents.missing.length > 0 ? (
            <p className={list["sheetNote"]}>
              Not stated yet: {inWords(contents.missing)}. New York’s Freelance
              Isn’t Free Act asks for five terms in writing.
            </p>
          ) : null}
          {failed ? (
            <p role="alert" className={sheet["failed"]}>
              That didn’t go through. Try again.
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Records what you both agree. Not legal advice.
          </p>
          <Button variant="move-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="move"
            type="submit"
            working={busy ? "Making the link" : undefined}
          >
            Copy their link
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
