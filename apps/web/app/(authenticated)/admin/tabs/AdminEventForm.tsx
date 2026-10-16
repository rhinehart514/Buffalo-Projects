"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import {
  AdminEventRecordSchema,
  emptyRecordFormValues,
  recordFormErrors,
  recordFormFields,
  recordFormValues,
  recordFromFormValues,
  type RecordFieldName,
  type RecordFormValues,
} from "@/events/recordForm";
import type { EventSourceRecord } from "@/events/schema";

const FIELDS = recordFormFields();
const INPUT_TYPE = { text: "text", url: "url", date: "date" } as const;

type Errors = Partial<Record<RecordFieldName | "form", string>>;

interface Props {
  /** The record being edited, or null for a new event. */
  readonly initial: EventSourceRecord | null;
  /** Saves a record that already passed AdminEventRecordSchema; returns server field errors. */
  readonly onSave: (record: EventSourceRecord) => Promise<Errors | null>;
  readonly onCancel: () => void;
  /** Overrides the submit button's label, e.g. when saving approves a draft. */
  readonly submitLabel?: string;
}

/**
 * Every input, label, help text, required marker, and validation message is
 * derived from EventSourceRecordSchema; the API validates with the same schema.
 */
export function AdminEventForm({
  initial,
  onSave,
  onCancel,
  submitLabel,
}: Props) {
  const [values, setValues] = useState<RecordFormValues>(() =>
    initial ? recordFormValues(initial, FIELDS) : emptyRecordFormValues(FIELDS),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = AdminEventRecordSchema.safeParse(
      recordFromFormValues(values, FIELDS),
    );
    if (!parsed.success) {
      setErrors(recordFormErrors(parsed.error));
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      setErrors((await onSave(parsed.data)) ?? {});
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="grid gap-5"
      noValidate
      onSubmit={(event) => void submit(event)}
      aria-label={initial ? `Edit ${initial.name}` : "Add an event"}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {FIELDS.map((field) => {
          const error = errors[field.name];
          const value = values[field.name];
          if (field.kind === "checkbox") {
            return (
              <Checkbox
                key={field.name}
                id={`admin-event-${field.name}`}
                label={field.label}
                description={field.description ?? undefined}
                error={error}
                checked={value === true}
                onCheckedChange={(checked) =>
                  setValues((current) => ({
                    ...current,
                    [field.name]: checked === true,
                  }))
                }
                className="min-h-11 sm:col-span-2"
              />
            );
          }
          return (
            <Field.Root key={field.name} invalid={error !== undefined}>
              <Field.Label>
                {field.label}
                {field.required ? (
                  <span aria-hidden="true" className="text-destructive">
                    {" "}
                    *
                  </span>
                ) : null}
              </Field.Label>
              <Input
                name={field.name}
                type={INPUT_TYPE[field.kind]}
                value={String(value)}
                required={field.required}
                aria-invalid={error !== undefined}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    [field.name]: event.target.value,
                  }))
                }
                disabled={field.name === "id" && initial !== null}
              />
              {field.description ? (
                <Field.Description>{field.description}</Field.Description>
              ) : null}
              {error ? (
                <p className="mt-1 text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </Field.Root>
          );
        })}
      </div>
      {errors.form ? (
        <p className="text-sm text-destructive" role="alert">
          {errors.form}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          status={saving ? "pending" : undefined}
          disabled={saving}
        >
          {submitLabel ?? (initial ? "Save event" : "Add event")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
