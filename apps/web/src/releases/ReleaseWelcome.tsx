"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import {
  RELEASE_RUN,
  RELEASES_PATH,
  releaseItemAnchor,
  type Release,
} from "./releases";
import styles from "./ReleaseWelcome.module.css";
import { RELEASE_SEEN_KEY, runDays, welcomeFor, type Welcome } from "./welcome";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { AGENT_LINE } from "@/profile/projects/agentLine";
import { todayIso } from "@/time/buffaloDate";

/** The three colours of the card's doors, in the order they repeat. */
const DOORS = ["green", "red", "gold"] as const;

function where(release: Release): string {
  return `Season's Launchings · Day ${release.day} of ${RELEASE_RUN.days}`;
}

/**
 * Tells a visitor about the release run (Dec 15 to Jan 1): the holiday card
 * sheet on a first visit to home or Projects, then one docked note for each
 * later day. What was shown is kept in this browser only. `?release=show`
 * opens the sheet again; a driven browser (tests, screenshots) sees neither
 * unless it asks that way.
 */
export function ReleaseWelcome() {
  const path = usePathname() ?? "";
  const forced = useSearchParams()?.get("release") === "show";
  const [welcome, setWelcome] = useState<Welcome | null>(null);
  useEffect(() => {
    if (welcome) {
      return;
    }
    try {
      const today = todayIso();
      if (forced) {
        setWelcome(welcomeFor({ today, seenDay: null, path: "/" }));
        return;
      }
      if (navigator.webdriver) {
        return;
      }
      const stored = window.localStorage.getItem(RELEASE_SEEN_KEY);
      const next = welcomeFor({
        today,
        seenDay: stored === null ? null : Number(stored),
        path,
      });
      if (next) {
        window.localStorage.setItem(RELEASE_SEEN_KEY, String(next.release.day));
        setWelcome(next);
      }
    } catch {
      // Storage is blocked: say nothing, so nothing is said on every page.
    }
  }, [forced, path, welcome]);
  const [closed, setClosed] = useState(false);
  if (!welcome || closed) {
    return null;
  }
  const close = () => setClosed(true);
  return welcome.kind === "sheet" ? (
    <ReleaseSheet release={welcome.release} onClose={close} />
  ) : (
    <ReleaseNote release={welcome.release} onClose={close} />
  );
}

function copyPrompt() {
  void navigator.clipboard.writeText(AGENT_LINE).then(
    () => say({ look: "toast", text: "Prompt copied", irreversible: true }),
    () =>
      say({
        look: "toast",
        tone: "failed",
        text: "Select it and copy instead",
        irreversible: true,
      }),
  );
}

function ReleaseSheet({
  release,
  onClose,
}: {
  release: Release;
  onClose: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  // The cursor starts on the step's one line, so no control opens ringed.
  const line = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    line.current?.focus();
  }, [step]);
  return (
    <Sheet
      title="Season's Launchings"
      hideTitle
      width="wide"
      onClose={onClose}
      initialFocus={line}
      side={<div className={styles["card"]} aria-hidden />}
    >
      {step === 1 ? (
        <div className={cn(sheet["body"], styles["step"])} key="release">
          <div className={styles["lead"]}>
            <p className={styles["where"]}>{where(release)}</p>
            <h2 className={styles["line"]} ref={line} tabIndex={-1}>
              Something new every day through <span>January 1</span>.
            </h2>
            <p className={styles["say"]}>
              This is the foundation. Start a project now and it gets each
              release first.
            </p>
          </div>
          <ol className={styles["doors"]} aria-label="The 18 days">
            {runDays().map(({ day, label }) => {
              const style = { "--i": day } as CSSProperties;
              if (day > release.day) {
                return (
                  <li
                    key={day}
                    className={styles["door"]}
                    data-door={DOORS[day % DOORS.length]}
                    style={style}
                  >
                    {label}
                  </li>
                );
              }
              return (
                <li key={day} style={style} className={styles["doorSlot"]}>
                  <Link
                    href={`${RELEASES_PATH}#day-${day}`}
                    className={styles["door"]}
                    data-door={day === release.day ? "today" : "open"}
                    aria-label={`Day ${day}, released`}
                    onClick={onClose}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ol>
          <ul className={styles["rows"]}>
            {release.items.map((item) => {
              const [action] = item.links;
              return (
                <li key={item.id} className={styles["row"]}>
                  <span className={styles["figure"]}>
                    {String(release.day).padStart(2, "0")}
                  </span>
                  <div className={styles["text"]}>
                    <p className={styles["name"]}>{item.title}</p>
                    <p className={styles["quiet"]}>{item.says}</p>
                  </div>
                  {action ? (
                    <Link
                      href={action.href}
                      className={styles["go"]}
                      onClick={onClose}
                    >
                      {action.label}
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className={cn(sheet["body"], styles["step"])} key="bring">
          <div className={styles["lead"]}>
            <p className={styles["where"]}>Step 2 of 2</p>
            <h2 className={styles["line"]} ref={line} tabIndex={-1}>
              Don&apos;t want to enter all your projects? Me neither.
            </h2>
            <p className={styles["say"]}>
              Send it to your AI. Paste this into Claude, ChatGPT or any agent.
              It finds what you&apos;re working on and hands back one link to
              open here.
            </p>
          </div>
          <p className={styles["prompt"]}>{AGENT_LINE}</p>
        </div>
      )}
      {step === 1 ? (
        <div className={sheet["foot"]} key="release-foot">
          <ButtonLink
            variant="ghost"
            className={styles["all"]}
            render={<Link href={RELEASES_PATH} onClick={onClose} />}
          >
            All releases
          </ButtonLink>
          <span className={sheet["promise"]} />
          <Button variant="ghost" onClick={onClose}>
            Not now
          </Button>
          <Button onClick={() => setStep(2)}>Next</Button>
        </div>
      ) : (
        <div className={sheet["foot"]} key="bring-foot">
          <Button variant="ghost" onClick={() => setStep(1)}>
            Back
          </Button>
          <span className={sheet["promise"]} />
          <ButtonLink
            variant="ghost"
            render={<Link href="/projects" onClick={onClose} />}
          >
            Start one by hand
          </ButtonLink>
          <Button onClick={copyPrompt}>Copy prompt</Button>
        </div>
      )}
    </Sheet>
  );
}

function ReleaseNote({
  release,
  onClose,
}: {
  release: Release;
  onClose: () => void;
}) {
  const [item] = release.items;
  if (!item) {
    return null;
  }
  return (
    <aside className={styles["note"]} aria-label="New release">
      <Button
        variant="ghost"
        size="xs"
        className={styles["noteClose"]}
        aria-label="Close"
        onClick={onClose}
      >
        <Icon name="x" size={16} />
      </Button>
      <p className={styles["where"]}>{where(release)}</p>
      <p className={styles["noteTitle"]}>{item.title}</p>
      <p className={styles["quiet"]}>{item.says}</p>
      <Link
        href={`${RELEASES_PATH}#${releaseItemAnchor(release, item)}`}
        className={styles["go"]}
        onClick={onClose}
      >
        See it
      </Link>
    </aside>
  );
}
