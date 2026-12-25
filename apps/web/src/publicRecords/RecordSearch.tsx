"use client";

import styles from "./RecordSearch.module.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

export interface RecordSearchField {
  readonly name: string;
  readonly label: string;
  readonly placeholder: string;
  readonly maxLength: number;
  readonly value: string | undefined;
}

/** A plain GET form, so an answer has its own link and works without scripts. */
export function RecordSearch({
  action,
  label,
  submit,
  fields,
}: {
  action: string;
  label: string;
  submit: string;
  fields: readonly RecordSearchField[];
}) {
  return (
    <form
      role="search"
      aria-label={label}
      action={action}
      method="get"
      className={styles["search"]}
    >
      {fields.map(({ name, label: fieldLabel, value, ...input }) => (
        <Field.Root key={`${name}?${value ?? ""}`} name={name}>
          <Field.Label>{fieldLabel}</Field.Label>
          <Input
            {...input}
            type="search"
            edge="strong"
            defaultValue={value}
            enterKeyHint="search"
            autoComplete="off"
          />
        </Field.Root>
      ))}
      <Button type="submit">{submit}</Button>
    </form>
  );
}
