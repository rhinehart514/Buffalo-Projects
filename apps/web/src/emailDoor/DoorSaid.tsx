"use client";

// The dark Say line that confirms what a door did, shown once on the page the
// person lands on after opening their link. Mounted once, in the root layout.

import { useEffect, useState } from "react";
import { z } from "zod";

import { DOOR_SAID_EVENT } from "./client";
import { DOOR_SAID_STORAGE_KEY } from "./contracts";
import styles from "./DoorSaid.module.css";

import "@/tokens/profileInstrument.css";

const SAID_FOR_MS = 4200;
const lineSchema = z.string().min(1);

export function DoorSaid() {
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const show = (text: string) => {
      try {
        window.sessionStorage.removeItem(DOOR_SAID_STORAGE_KEY);
      } catch {
        /* nothing stored to clear */
      }
      setSaid(text);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSaid(null), SAID_FOR_MS);
    };

    let stored: string | null = null;
    try {
      stored = window.sessionStorage.getItem(DOOR_SAID_STORAGE_KEY);
    } catch {
      stored = null;
    }
    if (stored) {
      show(stored);
    }

    const onSaid = (event: Event) => {
      const line = lineSchema.safeParse(
        event instanceof CustomEvent ? event.detail : null,
      );
      if (line.success) {
        show(line.data);
      }
    };
    window.addEventListener(DOOR_SAID_EVENT, onSaid);
    return () => {
      window.removeEventListener(DOOR_SAID_EVENT, onSaid);
      window.clearTimeout(timer);
    };
  }, []);

  if (!said) {
    return null;
  }
  return (
    <div data-instrument className={styles["wrap"]}>
      <p className={styles["say"]} role="status" aria-live="polite">
        {said}
      </p>
    </div>
  );
}
