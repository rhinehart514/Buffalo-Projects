"use client";

import QRCode from "qrcode";
import { useEffect, useMemo } from "react";

import { useLineup } from "../Lineup";

import styles from "./Stage.module.css";

import { moveLineup } from "@/events/lineupClient";

const POLL_MS = 2000;

/** A scannable code, drawn as one path in the page's own ink. */
function Code({ text, label }: { text: string; label: string }) {
  const drawn = useMemo(() => {
    try {
      const { size, data } = QRCode.create(text, {
        errorCorrectionLevel: "M",
      }).modules;
      let path = "";
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          if (data[row * size + column]) {
            path += `M${column} ${row}h1v1h-1z`;
          }
        }
      }
      return { size, path };
    } catch {
      return null;
    }
  }, [text]);
  return drawn ? (
    <figure className={styles["code"]}>
      <svg
        className={styles["codeArt"]}
        viewBox={`0 0 ${drawn.size} ${drawn.size}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
      >
        <path d={drawn.path} fill="currentColor" />
      </svg>
      <figcaption className={styles["codeCaption"]}>{label}</figcaption>
    </figure>
  ) : null;
}

function shortLink(link: string): string {
  return link.replace(/^https?:\/\/(www\.)?/u, "").replace(/\/$/u, "");
}

export function Stage({
  eventId,
  name,
  host,
  pageUrl,
}: {
  eventId: string;
  name: string;
  host: string;
  pageUrl: string;
}) {
  const { view, setView } = useLineup(eventId, POLL_MS);
  const entries = view?.entries ?? [];
  const nowIndex = entries.findIndex((entry) => entry.id === view?.nowId);
  const now = nowIndex >= 0 ? entries[nowIndex] : undefined;
  const upNext = entries.slice(nowIndex + 1, nowIndex + 4);

  // The host can run the night from the projector's keyboard too.
  useEffect(() => {
    if (!view?.canHost) {
      return undefined;
    }
    function onKey(event: KeyboardEvent) {
      const op =
        event.key === "ArrowRight" || event.key === " "
          ? "next"
          : event.key === "ArrowLeft"
            ? "previous"
            : null;
      if (op) {
        event.preventDefault();
        void moveLineup(eventId, { op })
          .then(setView)
          .catch(() => undefined);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view?.canHost, eventId, setView]);

  return (
    <main className={styles["stage"]} aria-live="polite">
      <p className={styles["event"]}>
        {name} <span className={styles["host"]}>· {host}</span>
      </p>
      {now ? (
        <div className={styles["now"]}>
          <div className={styles["nowText"]}>
            <p className={styles["label"]}>Now</p>
            <h1 className={styles["presenter"]}>{now.name}</h1>
            {now.link ? (
              <p className={styles["link"]}>{shortLink(now.link)}</p>
            ) : null}
          </div>
          {now.link ? (
            <Code text={now.link} label="Scan for their link" />
          ) : null}
        </div>
      ) : (
        <div className={styles["now"]}>
          <div className={styles["nowText"]}>
            <p className={styles["label"]}>
              {view?.done ? "That’s everyone" : "Take a spot"}
            </p>
            <h1 className={styles["presenter"]}>
              {view?.done ? "Thanks for showing your work." : name}
            </h1>
            <p className={styles["link"]}>{shortLink(pageUrl)}</p>
          </div>
          <Code text={pageUrl} label="Scan to take a spot" />
        </div>
      )}
      {upNext.length > 0 ? (
        <div className={styles["next"]}>
          <p className={styles["label"]}>Next up</p>
          <ol className={styles["nextList"]}>
            {upNext.map((entry) => (
              <li key={entry.id}>{entry.name}</li>
            ))}
          </ol>
        </div>
      ) : null}
    </main>
  );
}
