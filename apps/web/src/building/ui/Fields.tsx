"use client";

import { z } from "zod";

import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

export function TextField({
  label,
  name,
  value = "",
  multiline = false,
  required = false,
  type = "text",
  maxLength = 2000,
  hint,
}: {
  label: string;
  name: string;
  value?: string;
  multiline?: boolean;
  required?: boolean;
  type?: "text" | "url" | "date";
  maxLength?: number;
  hint?: string;
}) {
  const input = { name, defaultValue: value, required, maxLength };
  return (
    <Field.Root className="build-field">
      <Field.Label>{label}</Field.Label>
      {multiline ? (
        <Textarea {...input} rows={4} />
      ) : (
        <Input {...input} type={type} />
      )}
      {hint ? <Field.Description>{hint}</Field.Description> : null}
    </Field.Root>
  );
}

export function valueOf(data: FormData, name: string): string {
  return z
    .string()
    .parse(data.get(name) ?? "")
    .trim();
}
