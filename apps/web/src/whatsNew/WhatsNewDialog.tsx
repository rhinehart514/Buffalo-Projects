"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";

import { SEND_LABEL, type FeedbackKind, type FeedbackNote } from "./feedback";
import type { ShipEntry } from "./log";
import type { WhatsNewTab } from "./store";
import styles from "./WhatsNew.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Textarea } from "@/components/ui/Textarea";
import { Bug, ChatCircleDots, Lightbulb, Sparkle, X } from "@/icons";
import { cn } from "@/lib/utils";

export interface WhatsNewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab?: WhatsNewTab;
  onTabChange?: (tab: WhatsNewTab) => void;
  /** What shipped since this person last looked, newest first. */
  entries?: readonly ShipEntry[];
  /** "Friday": the day they last looked, or the first ship day. */
  since?: string;
  /** Replaces the What's new tab's body (a seasonal panel). */
  newPanel?: ReactNode;
  /** Replaces "New since <day>". */
  title?: string;
  /** False drops the Feedback tab: nobody is signed in to answer. */
  feedback?: boolean;
  /** Sends a note; resolves once it is stored. */
  onSend?: (kind: FeedbackKind, text: string) => Promise<FeedbackNote>;
}

/**
 * What's new, with a way to talk back (canvas: Explore · What's new modal +
 * feedback): two folder tabs over one card. The first lists what shipped
 * since you last looked; the second takes a note a person answers.
 */
export function WhatsNewDialog({
  open,
  onOpenChange,
  tab: controlledTab,
  onTabChange,
  entries = [],
  since = "",
  newPanel,
  title,
  feedback = true,
  onSend,
}: WhatsNewDialogProps) {
  const [ownTab, setOwnTab] = useState<WhatsNewTab>("new");
  const tab = controlledTab ?? ownTab;
  // The cursor starts on the pop-up itself, so no tab opens ringed.
  const popup = useRef<HTMLDivElement>(null);
  const choose = (next: WhatsNewTab) => {
    setOwnTab(next);
    onTabChange?.(next);
  };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles["scrim"]} />
        <Dialog.Popup
          ref={popup}
          initialFocus={popup}
          className={styles["modal"]}
          data-tab={tab}
        >
          <div
            className={styles["tabs"]}
            role="tablist"
            aria-label="What's new"
          >
            <TabButton
              active={tab === "new"}
              onClick={() => choose("new")}
              icon={<Sparkle aria-hidden />}
            >
              What&apos;s new
            </TabButton>
            {feedback ? (
              <TabButton
                active={tab === "feedback"}
                onClick={() => choose("feedback")}
                icon={<ChatCircleDots aria-hidden />}
              >
                Feedback
              </TabButton>
            ) : null}
          </div>
          <div className={styles["card"]} role="tabpanel">
            {tab === "new" || !feedback ? (
              <NewTab
                entries={entries}
                title={title ?? `New since ${since}`}
                panel={newPanel}
                onDone={() => onOpenChange(false)}
              />
            ) : (
              <FeedbackTab onSend={onSend} />
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Button
      variant="surface"
      type="button"
      role="tab"
      aria-selected={active}
      className={styles["tab"]}
      data-active={active || undefined}
      onClick={onClick}
    >
      {icon}
      {children}
    </Button>
  );
}

function Top({ children }: { children: ReactNode }) {
  return (
    <div className={styles["top"]}>
      <Dialog.Title className={styles["title"]}>{children}</Dialog.Title>
      <Dialog.Close className={styles["close"]} aria-label="Close">
        <X aria-hidden />
      </Dialog.Close>
    </div>
  );
}

function NewTab({
  entries,
  title,
  panel,
  onDone,
}: {
  entries: readonly ShipEntry[];
  title: string;
  panel: ReactNode;
  onDone: () => void;
}) {
  const [lead, ...rest] = entries;
  return (
    <>
      <Top>{title}</Top>
      {/* A panel brings its own foot (the holiday card's Maybe later and
          Open the card). */}
      {panel ?? (
        <>
          {lead ? <Lead entry={lead} /> : null}
          {rest.length ? (
            <div className={styles["more"]}>
              {rest.slice(0, 2).map((entry) => (
                <Tile key={entry.key} entry={entry} />
              ))}
            </div>
          ) : null}
          <div className={styles["foot"]} data-split>
            <Link
              href="/changelog"
              className={styles["every"]}
              onClick={onDone}
            >
              See every day we shipped →
            </Link>
            <Button
              variant="surface"
              type="button"
              className={styles["primary"]}
              onClick={onDone}
            >
              Got it
            </Button>
          </div>
        </>
      )}
    </>
  );
}

/** The lead change: its places to open, the first one picked out. */
function Lead({ entry }: { entry: ShipEntry }) {
  const links = entry.links.slice(0, 3);
  return (
    <div className={styles["lead"]}>
      <div className={styles["leadVisual"]}>
        {links.map((link, index) => (
          <Link
            key={link.href}
            href={link.href}
            className={styles["move"]}
            data-picked={index === 0 || undefined}
          >
            {index === 0 ? <Sparkle aria-hidden /> : null}
            {link.label}
          </Link>
        ))}
      </div>
      <div className={styles["leadText"]}>
        <p className={styles["leadTitle"]}>{entry.title}</p>
        <p className={styles["leadSays"]}>{entry.says}</p>
      </div>
    </div>
  );
}

function Tile({ entry }: { entry: ShipEntry }) {
  return (
    <div className={styles["tile"]}>
      <div className={styles["tileVisual"]}>
        {entry.links.slice(0, 3).map((link) => (
          <Link key={link.href} href={link.href} className={styles["fact"]}>
            <span>{link.label}</span>
            <span className={styles["factArea"]}>{entry.area}</span>
          </Link>
        ))}
      </div>
      <p className={styles["tileTitle"]}>{entry.title}</p>
    </div>
  );
}

function FeedbackTab({ onSend }: { onSend: WhatsNewDialogProps["onSend"] }) {
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    if (!onSend || !text.trim()) {
      return;
    }
    setState("sending");
    setError(null);
    try {
      await onSend(kind, text.trim());
      setText("");
      setState("sent");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
      setState("idle");
    }
  };
  return (
    <>
      <Top>Tell us what&apos;s off</Top>
      <div className={styles["feedbackBody"]}>
        <div className={styles["kinds"]} role="radiogroup" aria-label="Kind">
          {(
            [
              ["broken", "Something's broken", <Bug key="b" aria-hidden />],
              ["idea", "I have an idea", <Lightbulb key="i" aria-hidden />],
            ] as const
          ).map(([value, label, icon]) => (
            <Button
              variant="surface"
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              className={styles["kind"]}
              data-picked={kind === value || undefined}
              onClick={() => setKind(value)}
            >
              <span className={styles["kindVisual"]}>{icon}</span>
              <span className={styles["kindLabel"]}>{label}</span>
            </Button>
          ))}
        </div>
        <Textarea
          className={styles["message"]}
          aria-label="Your note"
          value={text}
          maxLength={2000}
          onChange={(event) => {
            setText(event.target.value);
            setState("idle");
          }}
        />
        <div className={styles["timeline"]}>
          <div className={styles["track"]} aria-hidden>
            <span className={styles["sentDot"]} />
            <span className={styles["trackLine"]} />
            <span className={styles["replyDot"]} />
          </div>
          <div className={styles["trackLabels"]}>
            <p>
              <strong>You send it</strong>
              <span>Today</span>
            </p>
            <p data-end>
              <strong>A person replies</strong>
              <span>Within 24–48 hours</span>
            </p>
          </div>
        </div>
      </div>
      <div className={styles["foot"]}>
        <p
          className={cn(styles["status"], error && styles["error"])}
          role="status"
        >
          {error ?? (state === "sent" ? "Sent. It's in your side rail." : "")}
        </p>
        <Button
          variant="surface"
          type="button"
          className={styles["primary"]}
          disabled={!text.trim() || state === "sending"}
          onClick={() => void send()}
        >
          {SEND_LABEL[kind]}
        </Button>
      </div>
    </>
  );
}
