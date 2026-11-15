"use client";

// The dark Say line that confirms what a door did, shown once on the page the
// person lands on after opening their link. Mounted once, in the root layout.

import { useEffect, useState } from "react";

import { DOOR_SAID_STORAGE_KEY } from "./contracts";
import styles from "./DoorSaid.module.css";

import "@/tokens/profileInstrument.css";

const SAID_FOR_MS = 4200;

export function DoorSaid() {
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    let text: string | null = null;
    try {
      text = window.sessionStorage.getItem(DOOR_SAID_STORAGE_KEY);
      window.sessionStorage.removeItem(DOOR_SAID_STORAGE_KEY);
    } catch {
      text = null;
    }
    if (!text) {
      return undefined;
    }
    setSaid(text);
    const timer = window.setTimeout(() => setSaid(null), SAID_FOR_MS);
    return () => window.clearTimeout(timer);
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
