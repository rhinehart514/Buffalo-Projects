"use client";

import { useId, useState } from "react";

import styles from "./Funding.module.css";

import { Input } from "@/components/ui/Input";
import { readNeed, sayNeed } from "@/funding/need";

/** How much someone needs, typed any way people type money. */
export function NeedField({
  need,
  onChange,
}: {
  readonly need: number | null;
  readonly onChange: (need: number | null) => void;
}) {
  const id = useId();
  const [typed, setTyped] = useState("");
  // The address leads: a shared link fills the field, clearing it empties it.
  const said = need === null ? "" : sayNeed(need);
  const text = readNeed(typed) === need ? typed : said;
  const unread = text.trim() !== "" && readNeed(text) === null;
  return (
    <div className={styles["need"]}>
      <label htmlFor={id}>I need</label>
      <Input
        id={id}
        className={styles["needAmount"]}
        aria-invalid={unread || undefined}
        placeholder="how much?"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(readNeed(event.target.value));
        }}
        onBlur={() => {
          if (need !== null) {
            setTyped(said);
          }
        }}
      />
    </div>
  );
}
