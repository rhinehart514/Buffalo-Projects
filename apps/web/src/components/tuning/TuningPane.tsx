"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import { controlFor, pickedValue, sliderValue } from "./tokenValue";
import styles from "./TuningPane.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { RotateCcw, SlidersHorizontal, X } from "@/icons";

/**
 * The tuning pane: every token in foundations.css as a slider, colour or text
 * field that sets its custom property on :root as you drag, then writes the
 * winners back into the file. Development only (DevTuning). ` toggles it.
 */

const SourceTokens = z.object({
  tokens: z.array(
    z.object({ name: z.string(), value: z.string(), group: z.string() }),
  ),
});
const WriteAnswer = z.object({
  written: z.array(z.string()).optional(),
  error: z.string().optional(),
});
type SourceToken = z.infer<typeof SourceTokens>["tokens"][number];

type Showing = "source" | "tuned";
type Tuned = Record<string, string>;

const STORED = "bp-tuning";
const SHOWING_OPTIONS = [
  { value: "source", label: "Source" },
  { value: "tuned", label: "Tuned" },
] as const;

function storedTuning(): Tuned {
  try {
    return z
      .record(z.string(), z.string())
      .parse(JSON.parse(sessionStorage.getItem(STORED) ?? "{}"));
  } catch {
    return {};
  }
}

function editing(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

async function fetchTokens(): Promise<SourceToken[]> {
  const response = await fetch("/api/dev/tokens", { cache: "no-store" });
  return SourceTokens.parse(await response.json()).tokens;
}

export function TuningPane() {
  const [open, setOpen] = useState(false);
  const [tokens, setTokens] = useState<SourceToken[]>([]);
  // Rendered only in the browser (ssr: false), so sessionStorage is there.
  const [tuned, setTuned] = useState<Tuned>(storedTuning);
  const [showing, setShowing] = useState<Showing>("tuned");
  const [query, setQuery] = useState("");
  const [said, setSaid] = useState("");
  const [writing, setWriting] = useState(false);
  const applied = useRef(new Set<string>());
  const pane = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void fetchTokens().then(setTokens);
  }, []);

  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        event.target instanceof Node &&
        pane.current?.contains(event.target)
      ) {
        setOpen(false);
        return;
      }
      if (event.key !== "`" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (editing(event.target)) {
        return;
      }
      event.preventDefault();
      setOpen((was) => !was);
    };
    window.addEventListener("keydown", toggle);
    return () => window.removeEventListener("keydown", toggle);
  }, []);

  // Opening puts the cursor in search: type a name, then drag.
  useEffect(() => {
    // Not on a touch screen, where focus would raise the keyboard over the list.
    if (open && window.matchMedia("(hover: hover)").matches) {
      search.current?.focus();
    }
  }, [open]);

  const source = useMemo(
    () => new Map(tokens.map((token) => [token.name, token.value])),
    [tokens],
  );
  // A tuned value equal to its source is no change.
  const changed = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(tuned).filter(
          ([name, value]) => source.get(name) !== value,
        ),
      ),
    [tuned, source],
  );
  const changedCount = Object.keys(changed).length;

  useEffect(() => {
    sessionStorage.setItem(STORED, JSON.stringify(changed));
    const root = document.documentElement;
    const live = showing === "tuned" ? changed : {};
    for (const name of applied.current) {
      if (!(name in live)) {
        root.style.removeProperty(name);
      }
    }
    for (const [name, value] of Object.entries(live)) {
      root.style.setProperty(name, value);
    }
    applied.current = new Set(Object.keys(live));
  }, [changed, showing]);

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const byGroup = new Map<string, SourceToken[]>();
    for (const token of tokens) {
      const current = tuned[token.name] ?? token.value;
      if (
        needle &&
        !token.name.includes(needle) &&
        !current.toLowerCase().includes(needle) &&
        !token.group.toLowerCase().includes(needle)
      ) {
        continue;
      }
      byGroup.set(token.group, [...(byGroup.get(token.group) ?? []), token]);
    }
    return [...byGroup];
  }, [tokens, tuned, query]);

  const set = (name: string, value: string) => {
    setShowing("tuned");
    setSaid("");
    setTuned((was) => ({ ...was, [name]: value }));
  };
  const reset = (name: string) =>
    setTuned((was) =>
      Object.fromEntries(Object.entries(was).filter(([key]) => key !== name)),
    );

  const writeBack = async () => {
    setWriting(true);
    const response = await fetch("/api/dev/tokens", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ changes: changed }),
    });
    const body = WriteAnswer.parse(await response.json());
    setWriting(false);
    if (!response.ok) {
      setSaid(body.error ?? "Write back failed");
      return;
    }
    const count = body.written?.length ?? 0;
    setSaid(
      `Wrote ${count} ${count === 1 ? "value" : "values"} to foundations.css`,
    );
    // The new source equals the tuned values, so they stop counting as changes.
    setTokens(await fetchTokens());
  };

  return (
    <>
      <Button
        variant="secondary"
        size="icon"
        aria-label={open ? "Close the tuning pane" : "Open the tuning pane"}
        aria-expanded={open}
        className={styles["corner"]}
        onClick={() => setOpen((was) => !was)}
      >
        <SlidersHorizontal size={16} />
      </Button>
      {open ? (
        <aside className={styles["pane"]} aria-label="Design tokens" ref={pane}>
          <header className={styles["head"]}>
            <h2 className={styles["title"]}>
              Tokens
              <span className={styles["count"]}>
                {changedCount > 0
                  ? `${changedCount} changed`
                  : `${tokens.length} from foundations.css`}
              </span>
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close the tuning pane"
              onClick={() => setOpen(false)}
            >
              <X size={16} />
            </Button>
          </header>
          <div className={styles["tools"]}>
            <Input
              ref={search}
              type="search"
              placeholder={`Search ${tokens.length} tokens`}
              aria-label="Search tokens"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className={styles["ab"]}>
              <SegmentedControl
                label="Show values from"
                options={SHOWING_OPTIONS}
                value={showing}
                onValueChange={setShowing}
              />
            </div>
          </div>
          <div className={styles["list"]}>
            {groups.map(([group, members]) => (
              <section key={group}>
                <h3 className={styles["groupName"]}>{group}</h3>
                {members.map((token) => (
                  <TokenRow
                    key={token.name}
                    token={token}
                    value={tuned[token.name] ?? token.value}
                    changed={token.name in changed}
                    onChange={(value) => set(token.name, value)}
                    onReset={() => reset(token.name)}
                  />
                ))}
              </section>
            ))}
            {groups.length === 0 ? (
              <p className={styles["none"]}>
                {tokens.length === 0
                  ? "Reading foundations.css"
                  : "No token matches"}
              </p>
            ) : null}
          </div>
          <footer className={styles["foot"]}>
            <p className={styles["said"]} role="status">
              {said || (
                <span className={styles["hint"]}>
                  <Key>`</Key> opens and closes
                </span>
              )}
            </p>
            <Button
              variant="ghost"
              size="sm"
              disabled={changedCount === 0}
              onClick={() => setTuned({})}
            >
              Reset all
            </Button>
            <Button
              size="sm"
              disabled={changedCount === 0 || writing}
              status={writing ? "pending" : "idle"}
              onClick={() => void writeBack()}
            >
              {changedCount > 0 ? `Write back ${changedCount}` : "Write back"}
            </Button>
          </footer>
        </aside>
      ) : null}
    </>
  );
}

function TokenRow({
  token,
  value,
  changed,
  onChange,
  onReset,
}: {
  token: SourceToken;
  value: string;
  changed: boolean;
  onChange: (value: string) => void;
  onReset: () => void;
}) {
  const control = controlFor(token.name, value);
  return (
    <div className={styles["row"]} data-changed={changed || undefined}>
      <div className={styles["name"]}>
        <span className={styles["token"]}>{token.name}</span>
        {changed ? (
          <Button
            variant="ghost"
            size="xs"
            aria-label={`Reset ${token.name} to ${token.value}`}
            onClick={onReset}
          >
            <RotateCcw size={12} />
          </Button>
        ) : null}
      </div>
      <div className={styles["control"]}>
        {control.kind === "color" ? (
          <Input
            type="color"
            variant="surface"
            aria-label={`${token.name} colour`}
            className={styles["swatch"]}
            value={control.hex}
            onChange={(event) =>
              onChange(pickedValue(control, event.target.value))
            }
          />
        ) : null}
        {control.kind === "number" ? (
          <input
            type="range"
            aria-label={token.name}
            className={styles["slider"]}
            min={Math.min(control.min, control.number)}
            max={Math.max(control.max, control.number)}
            step={control.step}
            value={control.number}
            onChange={(event) =>
              onChange(sliderValue(control, Number(event.target.value)))
            }
          />
        ) : null}
        <Input
          aria-label={`${token.name} value`}
          className={styles["value"]}
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}
