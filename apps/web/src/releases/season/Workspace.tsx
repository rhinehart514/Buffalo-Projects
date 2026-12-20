"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { EarlyBuilderPass } from "./EarlyBuilderPass";
import { insideLabel, nextDoorSentence, type SeasonNow } from "./handoff";
import { isPassDay } from "./season";
import { SeasonCard } from "./SeasonCard";
import styles from "./Workspace.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { seasonFonts } from "@/fonts/season";
import { ArrowLeft, Gift, MailOpen, X } from "@/icons";
import { cn } from "@/lib/utils";
import { AGENT_LINE } from "@/profile/projects/agentLine";

/*
 * The holiday card inside the workspace (canvas: Explore · Releases as
 * presents). 1 the What's new pop-up hands you an envelope; 2 the envelope
 * lifts and the site turns to felt; 3 the card lands with Back to Projects
 * and Esc; 4 it opens like the public card; 5 Back folds it into the sidebar,
 * where it stays until Jan 5.
 */

const FOLDED_KEY = "buffalo:season-card";
const FOLDED_EVENT = "buffalo:season-card";

function readFolded(): boolean {
  try {
    return window.localStorage.getItem(FOLDED_KEY) === "folded";
  } catch {
    return false;
  }
}

function subscribeFolded(onChange: () => void): () => void {
  window.addEventListener(FOLDED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(FOLDED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function writeFolded(): void {
  try {
    window.localStorage.setItem(FOLDED_KEY, "folded");
  } catch {
    // Private mode: the card still folds for this visit.
  }
  window.dispatchEvent(new Event(FOLDED_EVENT));
}

/** Whether this browser has opened the card once, so it lives in the sidebar. */
export function useSeasonFolded(): boolean {
  return useSyncExternalStore(subscribeFolded, readFolded, () => false);
}

/** The card's art, fetched while the pop-up is up so the card lands whole. */
const CARD_ART = [
  "card-front.webp",
  "envelope.webp",
  "paper.webp",
  "grain.png",
  "door-rocket.svg",
  "swung-door.svg",
];

function useCardArt(): void {
  useEffect(() => {
    for (const file of CARD_ART) {
      const image = new window.Image();
      image.decoding = "async";
      image.src = `/releases/season/${file}`;
    }
  }, []);
}

/** The small envelope with the card peeking out, as on the pop-up's banner. */
export function SeasonEnvelope({ className }: { className?: string }) {
  return (
    <div className={cn(styles["envelope"], className)} aria-hidden="true">
      <div className={styles["envelopeBack"]} />
      <div className={styles["peek"]}>
        <span className={styles["peekScript"]}>Season’s</span>
        <span className={styles["peekTitle"]}>Launchings</span>
      </div>
      <span className={styles["envelopeFront"]} />
      <span className={styles["stamp"]} />
      <span className={styles["address"]}>To Buffalo’s builders</span>
    </div>
  );
}

/** The red button whose fill wipes to green and back, as drawn. */
export function HolidayButton({
  children,
  onClick,
  size = "md",
}: {
  children: ReactNode;
  onClick: () => void;
  size?: "sm" | "md";
}) {
  return (
    <Button
      variant="surface"
      type="button"
      className={styles["holidayButton"]}
      data-size={size}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function copyAgentLine() {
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

/**
 * The What's new tab's body while the card is out: the banner with the
 * envelope, what's behind the newest open door, and the way in.
 */
export function SeasonPanel({
  now,
  onLater,
  onOpen,
}: {
  now: SeasonNow;
  onLater: () => void;
  onOpen: (from: DOMRect | null) => void;
}) {
  const envelope = useRef<HTMLDivElement>(null);
  useCardArt();
  // Next turns the list over to the second card: the line that hands a
  // person's projects to their agent, so nobody types them in.
  const [bring, setBring] = useState(false);
  const items = now.open?.items ?? [];
  const shown = items.slice(0, 3);
  const more = items.length - shown.length;
  return (
    <div className={cn(styles["panel"], seasonFonts)}>
      <div className={styles["banner"]}>
        <div className={styles["bannerCopy"]}>
          <span className={styles["bannerKicker"]}>Season’s</span>
          <span className={styles["bannerTitle"]}>Launchings</span>
          <p className={styles["bannerSub"]}>
            A door every weekday until Jan 5. {nextDoorSentence(now)}
          </p>
        </div>
        <div ref={envelope} className={styles["bannerEnvelope"]}>
          <SeasonEnvelope />
        </div>
      </div>
      {bring ? (
        <>
          <div className={styles["inside"]}>
            <p className={styles["insideLabel"]}>Send it to your AI</p>
            <p className={styles["bringTitle"]}>
              Don’t want to enter all your projects? Me neither.
            </p>
            <p className={styles["bringSays"]}>
              Paste this into Claude, ChatGPT or any agent. It finds what you’re
              working on and hands back one link to open here.
            </p>
            <p className={styles["bringLine"]}>{AGENT_LINE}</p>
          </div>
          <div className={styles["footer"]}>
            <Button
              variant="surface"
              type="button"
              className={styles["later"]}
              onClick={() => setBring(false)}
            >
              Back
            </Button>
            <HolidayButton onClick={copyAgentLine}>Copy prompt</HolidayButton>
          </div>
        </>
      ) : (
        <>
          <div className={styles["inside"]}>
            <p className={styles["insideLabel"]}>{insideLabel(now)}</p>
            {shown.length ? (
              <ul className={styles["insideList"]}>
                {shown.map((item) => {
                  const [action] = item.links;
                  return (
                    <li key={item.id} className={styles["insideRow"]}>
                      <Gift aria-hidden="true" className={styles["gift"]} />
                      <span className={styles["insideTitle"]}>
                        {item.title}
                      </span>
                      {action ? (
                        <Link
                          href={action.href}
                          className={styles["insideAction"]}
                        >
                          {action.label} →
                        </Link>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {more > 0 ? (
              <p className={styles["insideMore"]}>
                + {more} more behind the door
              </p>
            ) : null}
          </div>
          <div className={styles["footer"]}>
            <Button
              variant="surface"
              type="button"
              className={styles["later"]}
              onClick={onLater}
            >
              Maybe later
            </Button>
            <Button
              variant="surface"
              type="button"
              className={styles["next"]}
              onClick={() => setBring(true)}
            >
              Next
            </Button>
            <HolidayButton
              onClick={() =>
                onOpen(envelope.current?.getBoundingClientRect() ?? null)
              }
            >
              <MailOpen aria-hidden="true" />
              Open the card
            </HolidayButton>
          </div>
        </>
      )}
    </div>
  );
}

/** Where a rect sits relative to the viewport's centre, for the lift and fold. */
function offsetFrom(rect: DOMRect | null): CSSProperties {
  if (!rect || typeof window === "undefined") {
    return {};
  }
  const x = rect.left + rect.width / 2 - window.innerWidth / 2;
  const y = rect.top + rect.height / 2 - window.innerHeight / 2;
  const scale = Math.max(0.04, rect.width / Math.min(window.innerWidth, 1040));
  return {
    "--from-x": `${Math.round(x)}px`,
    "--from-y": `${Math.round(y)}px`,
    "--from-scale": scale.toFixed(3),
  } as CSSProperties;
}

type Phase = "lifting" | "open" | "folding";

/**
 * The card over the workspace: felt fills the screen, the site's nav is gone,
 * and Back to Projects (or Esc) folds it into its sidebar item.
 */
export function SeasonOverlay({
  today,
  from,
  foldTo,
  onFolded,
  backLabel = "Back to Projects",
}: {
  today: string;
  /** A signed-out visitor is not on Projects, so the host says "Back". */
  backLabel?: string;
  /** The pop-up's envelope, where the lift starts. */
  from: DOMRect | null;
  /** The sidebar item the card folds into. */
  foldTo: () => DOMRect | null;
  onFolded: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("lifting");
  const [view, setView] = useState<"front" | "spread">("front");
  const [door, setDoor] = useState<number | null>(null);
  const [target, setTarget] = useState<CSSProperties>({});
  const back = useRef<HTMLButtonElement>(null);
  const [start] = useState(() => offsetFrom(from));

  const fold = useCallback(() => {
    setTarget(offsetFrom(foldTo()));
    setPhase("folding");
    writeFolded();
  }, [foldTo]);

  return (
    <Dialog.Root
      open
      onOpenChange={(next) => {
        if (next || phase === "folding") {
          return;
        }
        // Esc shuts an open door's tag or popover first; the dialog keeps
        // the key from the card's own listener. Then it folds the card.
        if (door !== null) {
          setDoor(null);
        } else {
          fold();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Popup
          className={cn(styles["overlay"], seasonFonts)}
          data-phase={phase}
          aria-label="Season’s Launchings"
          initialFocus={back}
          finalFocus={() =>
            document.querySelector<HTMLElement>("[data-season-item] button")
          }
          style={phase === "folding" ? { ...start, ...target } : start}
          onAnimationEnd={(event) => {
            if (event.target !== event.currentTarget) {
              return;
            }
            if (phase === "lifting") {
              setPhase("open");
            } else if (phase === "folding") {
              onFolded();
            }
          }}
        >
          <div className={styles["bar"]}>
            <Button
              variant="surface"
              ref={back}
              type="button"
              className={styles["back"]}
              onClick={fold}
            >
              <ArrowLeft aria-hidden="true" />
              {backLabel}
              <kbd className={styles["esc"]}>Esc</kbd>
            </Button>
            <span className={styles["brand"]}>
              <img
                src="/releases/season/mark.svg"
                alt=""
                width={28}
                height={28}
              />
              Buffalo Projects
            </span>
            <Button
              variant="surface"
              type="button"
              className={styles["close"]}
              aria-label="Close the card"
              onClick={fold}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className={styles["stage"]}>
            {phase === "lifting" ? (
              <SeasonEnvelope className={styles["flying"]} />
            ) : isPassDay(today) && door === 5 ? (
              // From Jan 5 the last door opens onto the pass, as on /releases.
              <EarlyBuilderPass today={today} />
            ) : (
              <div className={styles["card"]}>
                <SeasonCard
                  today={today}
                  view={view}
                  door={door}
                  onView={(nextView, nextDoor) => {
                    setView(nextView);
                    setDoor(nextDoor ?? null);
                  }}
                />
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The card's place in the sidebar once it has been opened, until Jan 5. */
export function SeasonNavItem({
  now,
  onOpen,
  itemRef,
}: {
  now: SeasonNow;
  onOpen: () => void;
  itemRef?: (node: HTMLButtonElement | null) => void;
}) {
  return (
    <Button
      variant="surface"
      ref={itemRef}
      type="button"
      className={styles["navItem"]}
      aria-label={
        now.next
          ? `Season’s Launchings, Door ${now.next.number} opens ${now.next.when}`
          : "Season’s Launchings"
      }
      onClick={onOpen}
    >
      <MailOpen aria-hidden="true" className={styles["navIcon"]} />
      <span className={styles["navLabel"]}>Season’s Launchings</span>
      {now.next ? (
        <span className={styles["chip"]} aria-hidden="true">
          {now.next.number}
        </span>
      ) : null}
    </Button>
  );
}

/** After the fold: where the card went, and the way back to it. */
export function SeasonToast({
  now,
  onReopen,
}: {
  now: SeasonNow;
  onReopen: () => void;
}) {
  return (
    <div className={styles["toast"]} role="status">
      <ArrowLeft aria-hidden="true" className={styles["toastArrow"]} />
      <span>
        The card is in your <span className={styles["offPhone"]}>sidebar</span>
        <span className={styles["onPhone"]}>menu</span>. {nextDoorSentence(now)}
      </span>
      <HolidayButton size="sm" onClick={onReopen}>
        Reopen
      </HolidayButton>
    </div>
  );
}
