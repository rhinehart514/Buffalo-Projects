"use client";

import type { ReactNode } from "react";

import s from "./Settings.module.css";

import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import fi from "@/profile/Instrument.module.css";

interface SectionCardProps {
  /** Its anchor: #account, #vouches, #alerts, #danger. */
  id: string;
  title: string;
  danger?: boolean;
  children: ReactNode;
}

/** One part of Settings: a hairline, its label, then its rows. */
export function SectionCard({ id, title, danger, children }: SectionCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 border-t border-line pt-4"
      data-tone={danger ? "danger" : undefined}
    >
      <h2 id={`${id}-heading`} className="text-micro text-ink-3 uppercase">
        {title}
      </h2>
      <div className="flex flex-col font-sans">{children}</div>
    </section>
  );
}

interface SettingsRowProps {
  className?: string;
  children: ReactNode;
}

export function SettingsRow({ className, children }: SettingsRowProps) {
  return <div className={cn("py-2.5", className)}>{children}</div>;
}

/** One line of settings: what it is, what it says, and its action at the right. */
export function SettingsLine({
  name,
  says,
  children,
}: {
  name: ReactNode;
  says?: ReactNode;
  /** The action, or a switch. */
  children?: ReactNode;
}) {
  return (
    <div className={s["row"]}>
      <div className={s["rowText"]}>
        <p className={s["name"]}>{name}</p>
        {says ? <p className={s["says"]}>{says}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** A form field: its label on the left edge, then the well. */
export function SettingsField({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={s["field"]}>
      <label htmlFor={id} className={s["fieldLabel"]}>
        {label}
      </label>
      {children}
    </div>
  );
}

/**
 * Quiet rows in the shape of the real ones, so nothing moves when they land.
 * The region says it is loading; the rows themselves are decoration.
 */
export function SettingsWaiting({
  what,
  rows = 3,
}: {
  what: string;
  rows?: number;
}) {
  return (
    <div role="status" aria-label={`Loading ${what}`} className={s["waiting"]}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={s["waitingRow"]}>
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-3 w-80 max-w-full" />
        </div>
      ))}
    </div>
  );
}

interface SettingsInputProps {
  id: string;
  ariaLabel?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  maxLength?: number;
  disabled?: boolean;
}

export function SettingsInput({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
  disabled,
}: SettingsInputProps) {
  return (
    <Input
      id={id}
      aria-label={ariaLabel}
      type={type}
      value={value}
      placeholder={placeholder}
      maxLength={maxLength}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-10 px-3 py-0 font-sans", fi["setName"])}
    />
  );
}

interface SettingsInlineActionProps {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** "bad" reads as danger: a word in the danger colour. */
  tone?: "bad";
}

export function SettingsInlineAction({
  children,
  onClick,
  disabled,
  tone,
}: SettingsInlineActionProps) {
  return (
    <button
      type="button"
      className={fi["quiet"]}
      data-size="small"
      data-tone={tone}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
