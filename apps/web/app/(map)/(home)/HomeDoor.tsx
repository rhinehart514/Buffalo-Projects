"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import styles from "./Home.module.css";

import { RocketMark } from "@/icons";
import { onWords, takeWords } from "@/shell/wordsOnTheWay";

/*
 * Home is two things at one address. `/` is the front: the question and what
 * is open in Buffalo now, printed by the server. Answer the question and the
 * working screens open in its place, at /?on=…, with no reload; back brings
 * the front again. Their code and data load when they are first wanted.
 */

const loadDoor = () => import("@/whole/Door");

function Opening() {
  return (
    <div
      className={styles["opening"]}
      data-page-sheet=""
      data-working=""
      role="status"
    >
      <RocketMark s={44} />
      <span className="sr-only">Opening</span>
    </div>
  );
}

const Door = dynamic(() => loadDoor().then((door) => door.Door), {
  ssr: false,
  loading: Opening,
});

interface Home {
  /** Opens the working screens on what they said. */
  readonly start: (said: string) => void;
  /** They are about to: fetch the code ahead of the press. */
  readonly ready: () => void;
}

const HomeContext = createContext<Home>({
  start: () => undefined,
  ready: () => undefined,
});

export const useHome = () => use(HomeContext);

/** The screen the address names. Its own part, so the front stays static. */
function Address({
  onChange,
  start,
}: {
  onChange: (on: string | null) => void;
  start: Home["start"];
}) {
  const params = useSearchParams(),
    on = params.get("on"),
    said = params.get("said")?.trim();
  useEffect(() => {
    // Sent before the page woke: the form came back here with their words.
    if (said && !on) {
      window.history.replaceState(null, "", "/");
      start(said);
      return;
    }
    onChange(on);
  }, [on, said, onChange, start]);
  return null;
}

export function HomeDoor({ children }: { children: ReactNode }) {
  const [on, setOn] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const moved = useCallback((next: string | null) => {
    setOn(next);
    if (!next) {
      setSaid(null);
    }
  }, []);
  const home = useMemo<Home>(
    () => ({
      start: (words) => {
        setSaid(words);
        window.history.pushState(null, "", "/?on=today");
        window.scrollTo(0, 0);
      },
      ready: () => void loadDoor(),
    }),
    [],
  );
  useEffect(() => {
    // Typed into the box on another page, or in ⌘K here.
    const hear = () => {
      const words = takeWords();
      if (words) {
        home.start(words);
      }
    };
    hear();
    return onWords(hear);
  }, [home]);
  return (
    <HomeContext value={home}>
      <Suspense fallback={null}>
        <Address onChange={moved} start={home.start} />
      </Suspense>
      {on ? <Door at={on} said={said} /> : children}
    </HomeContext>
  );
}
