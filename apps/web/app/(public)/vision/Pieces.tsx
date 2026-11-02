"use client";

import { Link } from "next-view-transitions";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import styles from "./BuildSeason.module.css";
import GlassFolder from "./GlassFolder";
import { Honeypot, useSignup } from "./Waitlist";

import {
  BUILD_SEASON_ORG_ASKS,
  buildSeasonArtPath,
  type BuildSeasonNotifyWhen,
  type BuildSeasonPieceId,
  type BuildSeasonStage,
} from "@/buildSeason/pieces";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import AnalyticsService from "@/services/analyticsService";
import "@/tokens/buildSeasonSurfaces.css";

export interface Piece {
  id: BuildSeasonPieceId;
  title: string;
  stage: BuildSeasonStage;
  /** The folder's second line: "Live", "Testing this winter", "Later". */
  stageLabel: string;
  files: { name: string; meta: string }[];
  /** The read-more: one sentence. */
  line: string;
  link?: { href: string; text: string };
}

const WHEN: readonly { value: BuildSeasonNotifyWhen; text: string }[] = [
  { value: "testing", text: "in testing" },
  { value: "live", text: "live" },
];

type Who = "builder" | "organization";

/** The measured thumb that slides under the picked option of a toggle. */
function useThumb(picked: string) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const toggle = ref.current;
    if (!toggle) {
      return;
    }
    const measure = () => {
      const label = toggle.querySelector<HTMLElement>("label:has(:checked)");
      if (label && label.offsetWidth > 0) {
        toggle.style.setProperty("--thumb-x", `${label.offsetLeft}px`);
        toggle.style.setProperty("--thumb-w", `${label.offsetWidth}px`);
      }
    };
    measure();
    // A sheet that opens on arrival lays out after this runs; measure again
    // once the toggle has a size.
    const observer = new ResizeObserver(measure);
    observer.observe(toggle);
    return () => observer.disconnect();
  }, [picked]);
  return ref;
}

function Toggle<Value extends string>({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly { value: Value; text: string }[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const ref = useThumb(value);
  return (
    <span
      ref={ref}
      className={styles["toggle"]}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((option) => (
        <label key={option.value}>
          <Input
            variant="surface"
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.text}
        </label>
      ))}
    </span>
  );
}

/**
 * "Email me when it’s [in testing | live]", the choice inside the sentence.
 * Pieces an organization can act on first ask who it’s for.
 */
function NotifyForm({
  piece,
  others,
  onPick,
}: {
  piece: Piece;
  others: Piece[];
  onPick: (piece: Piece) => void;
}) {
  const id = useId();
  const orgAsk = BUILD_SEASON_ORG_ASKS[piece.id];
  const [who, setWho] = useState<Who>("builder");
  const [when, setWhen] = useState<BuildSeasonNotifyWhen>(
    piece.stage === "live" ? "live" : "testing",
  );
  const { status, error, submit } = useSignup();
  const subject = piece.stage === "live" ? "the next part is" : "it’s";

  if (status === "success") {
    const next = others.slice(0, 3);
    return (
      <div className={styles["sheetDone"]} role="status">
        <p>
          Done. Check your inbox: we&rsquo;ll email you when {subject}{" "}
          {when === "live" ? "live" : "in testing"}.
        </p>
        {next.length > 0 ? (
          <p className={styles["alsoWant"]}>
            Also want{" "}
            {next.map((other, index) => (
              <span key={other.id}>
                <Button
                  variant="surface"
                  type="button"
                  onClick={() => onPick(other)}
                >
                  {other.title}
                </Button>
                {index < next.length - 2
                  ? ", "
                  : index === next.length - 2
                    ? " or "
                    : "?"}
              </span>
            ))}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className={styles["sheetForm"]}
      onSubmit={(event) =>
        void submit(event, who, { piece: piece.id, when }).then((saved) => {
          if (saved) {
            AnalyticsService.track("bs_notify", { piece: piece.id, when, who });
          }
        })
      }
    >
      {orgAsk ? (
        <div className={styles["sheetAsk"]}>
          <span>This is</span>
          <Toggle
            name="who"
            label="This is"
            options={[
              { value: "builder", text: "for me" },
              { value: "organization", text: orgAsk.toLowerCase() },
            ]}
            value={who}
            onChange={setWho}
          />
        </div>
      ) : null}
      <div className={styles["sheetAsk"]}>
        <span>Email me when {subject}</span>
        <Toggle
          name="when"
          label={`Email me when ${subject}`}
          options={WHEN}
          value={when}
          onChange={setWhen}
        />
      </div>
      <div className={styles["listRow"]}>
        <label className="sr-only" htmlFor={id}>
          Email
        </label>
        <Input
          variant="surface"
          id={id}
          className={styles["input"]}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={who === "organization" ? "you@org.com" : "you@email.com"}
        />
        <Honeypot />
        <Button
          variant="surface"
          type="submit"
          className={styles["button"]}
          aria-busy={status === "pending"}
        >
          {status === "pending" ? "Adding you…" : "Notify me"}
        </Button>
      </div>
      <p className={styles["sheetFine"]}>
        One email now, one when it&rsquo;s ready. Unsubscribe anytime.
      </p>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
    </form>
  );
}

/**
 * The opened folder: its own art across the top, the name and one line on
 * it, and the ask. A native modal dialog, so focus and Escape just work.
 */
function Sheet({
  piece,
  others,
  onPick,
  onClose,
}: {
  piece: Piece;
  others: Piece[];
  onPick: (piece: Piece) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);
  // Play the exit, then close. Without motion the exit has no animation,
  // so the fallback timer closes it on the next tick.
  const close = () => {
    const dialog = ref.current;
    if (!dialog || dialog.dataset["closing"] !== undefined) {
      return;
    }
    dialog.dataset["closing"] = "";
    const done = () => dialog.close();
    const animated = dialog.getAnimations().length > 0;
    if (animated) {
      dialog.addEventListener("animationend", done, { once: true });
    }
    window.setTimeout(done, animated ? 320 : 0);
  };
  return (
    <dialog
      ref={ref}
      className={styles["sheet"]}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className={styles["sheetArt"]} aria-hidden="true">
        {/* Baked by `pnpm build-season:art`. */}
        <img
          src={buildSeasonArtPath(piece.id, "sheet")}
          alt=""
          width={560}
          height={220}
        />
      </div>
      <Button
        variant="surface"
        type="button"
        className={styles["sheetClose"]}
        aria-label="Close"
        onClick={close}
      >
        &times;
      </Button>
      <div className={styles["sheetBody"]}>
        <p className={styles["sheetStage"]}>{piece.stageLabel}</p>
        <h3 id={titleId}>{piece.title}</h3>
        <p className={styles["sheetLine"]}>
          {piece.line}
          {piece.link ? (
            <>
              {" "}
              <Link href={piece.link.href}>{piece.link.text} &rarr;</Link>
            </>
          ) : null}
        </p>
        <NotifyForm piece={piece} others={others} onPick={onPick} />
      </div>
    </dialog>
  );
}

const PAGE = "/vision";

/**
 * Every piece as a glass folder. Open one, pick a file, and read more. An
 * open sheet has its own address, /vision/<piece>, so it can be shared;
 * arriving there opens it.
 */
export function Pieces({
  pieces,
  open,
}: {
  pieces: Piece[];
  open?: BuildSeasonPieceId;
}) {
  const [reading, setReading] = useState<Piece | null>(
    () => pieces.find((piece) => piece.id === open) ?? null,
  );
  const read = (piece: Piece, from: "folder" | "button" | "also") => {
    AnalyticsService.track("bs_sheet_open", { piece: piece.id, from });
    window.history.replaceState(null, "", `${PAGE}/${piece.id}`);
    setReading(piece);
  };
  return (
    <>
      <ul className={styles["folders"]}>
        {pieces.map((piece, index) => (
          <li key={piece.id} className={styles["folderItem"]}>
            <GlassFolder
              label={piece.title}
              meta={piece.stageLabel}
              tone="dark"
              image={buildSeasonArtPath(piece.id, "folder")}
              files={piece.files}
              action="none"
              width={300}
              appearDelay={index * 90}
              onOpenChange={(isOpen) => {
                if (isOpen) {
                  AnalyticsService.track("bs_folder_open", { piece: piece.id });
                }
              }}
              onFileSelect={() => read(piece, "folder")}
            />
            <Button
              variant="surface"
              type="button"
              className={styles["readMore"]}
              onClick={() => read(piece, "button")}
            >
              Read more &rarr;
            </Button>
          </li>
        ))}
      </ul>
      {reading ? (
        <Sheet
          key={reading.id}
          piece={reading}
          // Suggest what isn't out yet first: that's the demand worth hearing.
          others={pieces
            .filter((piece) => piece.id !== reading.id)
            .sort(
              (left, right) =>
                Number(left.stage === "live") - Number(right.stage === "live"),
            )}
          onPick={(piece) => read(piece, "also")}
          onClose={() => {
            window.history.replaceState(null, "", PAGE);
            setReading(null);
          }}
        />
      ) : null}
    </>
  );
}
