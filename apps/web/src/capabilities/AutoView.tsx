"use client";

import { useId, useState, type FormEvent } from "react";

import styles from "./AutoView.module.css";
import { ask as askFor, StillWaiting } from "./client";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

export interface AutoField {
  readonly name: string;
  readonly about: string | null;
  readonly type: "text" | "number" | "json";
  readonly options: readonly string[];
  readonly needed: boolean;
  readonly start: string;
}

const isObject = (value: Json | undefined): value is JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);
/** askThem and wet_days, as a person writes them. */
const said = (key: string) => {
  const words = key
    .replaceAll(/([a-z])([A-Z])/gu, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const textOf = (value: Json) =>
  value === null
    ? "Not stated"
    : typeof value === "string"
      ? value
      : JSON.stringify(value);
const NAMES = ["name", "title", "headline", "label"];

/** An answer drawn from its own shape, for a capability with no screen yet. */
function Part({ value }: { readonly value: Json }) {
  if (Array.isArray(value)) {
    return value.length === 0 ? (
      <span>None</span>
    ) : value.every((each) => !isObject(each) && !Array.isArray(each)) ? (
      <span>{value.map((each) => textOf(each)).join(", ")}</span>
    ) : (
      <ul className={styles["rows"]}>
        {value.map((each, index) => (
          <li key={index}>
            <Part value={each} />
          </li>
        ))}
      </ul>
    );
  }
  if (!isObject(value)) {
    const text = textOf(value);
    return /^https?:\/\//u.test(text) ? (
      <Link href={text}>{new URL(text).hostname.replace(/^www\./u, "")}</Link>
    ) : (
      <span>{text}</span>
    );
  }
  const name = NAMES.find((key) => typeof value[key] === "string");
  const rest = Object.entries(value).filter(
    ([key, each]) =>
      key !== name &&
      key !== "id" &&
      each !== null &&
      !(Array.isArray(each) && each.length === 0),
  );
  return (
    <div className={styles["part"]}>
      {name ? <strong>{textOf(value[name] ?? null)}</strong> : null}
      <dl>
        {rest.map(([key, each]) => (
          <div key={key} data-deep={typeof each === "object" ? "" : undefined}>
            <dt>{said(key)}</dt>
            <dd>
              <Part value={each} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function OneField({ field }: { readonly field: AutoField }) {
  const id = useId();
  return (
    <Field.Root className={styles["field"]}>
      <Field.Label htmlFor={id}>{said(field.name)}</Field.Label>
      {field.options.length > 0 ? (
        <NativeSelect id={id} name={field.name} defaultValue={field.start}>
          <option value="">{field.needed ? "Pick one" : "Any"}</option>
          {field.options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </NativeSelect>
      ) : (
        <Input
          id={id}
          name={field.name}
          type={field.type === "number" ? "number" : "text"}
          step="any"
          defaultValue={field.start}
          required={field.needed}
        />
      )}
    </Field.Root>
  );
}

const readField = ({ type }: AutoField, text: string): Json =>
  type === "number"
    ? Number(text)
    : // SAFETY: JSON.parse only ever yields JSON values.
      type === "json"
      ? (JSON.parse(text) as Json)
      : text;

/** A working screen for any capability, from its input and its answer alone. */
export function AutoView({
  name,
  fields,
  act,
}: {
  readonly name: string;
  readonly fields: readonly AutoField[];
  readonly act: string;
}) {
  const [answer, setAnswer] = useState<Json | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const ask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setWorking(true);
    setSaid(null);
    try {
      const input = Object.fromEntries(
        fields.flatMap((field) => {
          const text = form.get(field.name);
          return typeof text === "string" && text !== ""
            ? [[field.name, readField(field, text)]]
            : [];
        }),
      );
      // SAFETY: the answer came over HTTP as JSON.
      setAnswer((await askFor(name, input)) as Json);
    } catch (error) {
      setAnswer(null);
      setSaid(
        error instanceof StillWaiting
          ? `Waiting for a yes: ${error.message}`
          : error instanceof Error
            ? error.message
            : "That didn't work. Try again.",
      );
    } finally {
      setWorking(false);
    }
  };
  return (
    <div className={styles["auto"]} data-fill-pane="">
      <form onSubmit={(event) => void ask(event)} className={styles["form"]}>
        {fields.map((field) => (
          <OneField key={field.name} field={field} />
        ))}
        <Button type="submit" disabled={working}>
          {act}
        </Button>
      </form>
      <div className={styles["answer"]} aria-live="polite">
        {said ? <p>{said}</p> : null}
        {answer === null ? null : <Part value={answer} />}
      </div>
    </div>
  );
}
