"use client";

import { useId, useState, type ReactNode } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";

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
  const id = useId();
  const input = {
    id,
    name,
    defaultValue: value,
    required,
    maxLength,
    "aria-describedby": hint ? `${id}-hint` : undefined,
  };
  return (
    <div className="build-field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea {...input} rows={4} />
      ) : (
        <input {...input} type={type} />
      )}
      {hint ? <small id={`${id}-hint`}>{hint}</small> : null}
    </div>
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
  return (
    <label className="build-check">
      <input type="checkbox" name={name} defaultChecked={checked} />
      <span>{children}</span>
    </label>
  );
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
          <label className="build-check">
            <input
              type="checkbox"
              checked={approved}
              onChange={(event) => setApproved(event.target.checked)}
            />
            <span>
              I reviewed this exact saved content and approve making it public.
            </span>
          </label>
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
