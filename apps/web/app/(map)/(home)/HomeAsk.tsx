"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import styles from "./Home.module.css";
import { useHome } from "./HomeDoor";

import { Link } from "@/components/common/Link";
import { AskField } from "@/components/patterns/AskField";
import { Button } from "@/components/ui/Button";
import { ArrowRight, ArrowUp } from "@/icons";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";
import { useSignedIn } from "@/shell/useShellSession";

const EXAMPLES = [
  "I make hot sauce",
  "Looking for a welding job, no nights",
  "I play in a band",
] as const;

/** Whether this browser holds something they started without an account. */
function startedHere(): boolean {
  try {
    // SAFETY: only whether the list holds anything is read, and optionally;
    // the working screens check the whole of it before they use it.
    const kept = JSON.parse(
      localStorage.getItem(LEFT_IN_BROWSER.wholeApp) ?? "null",
    ) as { things?: readonly object[] } | null;
    return Boolean(kept?.things?.length);
  } catch {
    return false;
  }
}

/** Home's one question. What they answer opens the working screens on it. */
export function HomeAsk() {
  const { start, ready } = useHome();
  const [started, setStarted] = useState(false);
  const signedIn = useSignedIn();
  useEffect(() => setStarted(startedHere()), []);
  // The field keeps its own words. When React held them, everything typed
  // while the working screens' code was still loading was wiped.
  const field = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const said = field.current?.value.trim() ?? "";
    if (said.length > 1) {
      start(said);
    }
  };
  return (
    <div className={styles["ask"]} data-asks="">
      <AskField
        ref={field}
        id="home-said"
        name="said"
        label="What you are making or looking for, in your own words"
        action="/"
        onSubmit={submit}
        onFocus={ready}
        placeholder="What are you making, or looking for?"
        button={
          <Button type="submit" size="icon" aria-label="Go">
            <ArrowUp size={21} aria-hidden="true" />
          </Button>
        }
      />
      <ul className={styles["examples"]} aria-label="For example">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <Button
              variant="secondary"
              onPointerEnter={ready}
              onClick={() => start(example)}
            >
              {example}
            </Button>
          </li>
        ))}
      </ul>
      {started || signedIn ? (
        <Link href="/?on=today" className={styles["pickUp"]}>
          Pick up where you left off
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
