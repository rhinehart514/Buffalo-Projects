"use client";

import { useState, type ReactNode } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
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

/** A labeled single choice. Values are the keys of `items`, in order. */
export function ChoiceField({
  label,
  items,
  name,
  value,
  defaultValue,
  onValueChange,
  className = "build-field",
}: {
  label: string;
  items: Record<string, string>;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}) {
  return (
    <Field.Root className={className}>
      <Field.Label nativeLabel={false}>{label}</Field.Label>
      <Select.Root
        name={name}
        value={value}
        defaultValue={defaultValue}
        items={items}
        onValueChange={(next) => {
          if (next !== null) {
            onValueChange?.(next);
          }
        }}
      >
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              {Object.entries(items).map(([id, itemLabel]) => (
                <Select.Item key={id} value={id}>
                  {itemLabel}
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Field.Root>
  );
}

export function CheckField({
  name,
  children,
  checked = false,
}: {
  name: string;
  children: ReactNode;
  checked?: boolean;
}) {
  return <Checkbox name={name} defaultChecked={checked} label={children} />;
}

export function PublicationControls({
  publication,
  busy,
  url,
  publish,
  withdraw,
}: {
  publication: "draft" | "published" | "withdrawn";
  busy: boolean;
  url: string;
  publish: () => Promise<boolean>;
  withdraw: () => Promise<boolean>;
}) {
  const [approved, setApproved] = useState(false);
  return (
    <div className="build-publication">
      <p>
        <strong>
          {publication === "published"
            ? "Published"
            : publication === "withdrawn"
              ? "Withdrawn"
              : "Private draft"}
        </strong>
      </p>
      {publication === "published" ? (
        <div className="build-actions">
          <a href={url} target="_blank" rel="noopener noreferrer">
            Open public page
          </a>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              void withdraw();
            }}
          >
            Withdraw publication
          </Button>
        </div>
      ) : (
        <>
          <Checkbox
            checked={approved}
            onCheckedChange={(next) => setApproved(next)}
            label="I reviewed this exact saved content and approve making it public."
          />
          <Button
            disabled={busy || !approved}
            onClick={() => {
              void publish().then((done) => {
                if (done) {
                  setApproved(false);
                }
              });
            }}
          >
            Publish reviewed content
          </Button>
        </>
      )}
      <small>
        Only the saved version is published. Editing creates a private draft.
        External copies cannot be recalled.
      </small>
    </div>
  );
}

export function valueOf(data: FormData, name: string): string {
  return z
    .string()
    .parse(data.get(name) ?? "")
    .trim();
}
