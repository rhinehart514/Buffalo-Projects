"use client";

import type { ReactNode } from "react";

import s from "./Settings.module.css";

import { SectionHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  /** Its anchor: #profile, #account, #agents, #vouches, #alerts, #danger. */
  id: string;
  title: string;
  /** A word or link at the heading's far end. */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * One part of Settings: its title, then its rows together on one card, a
 * hairline between each. The heading sits on the page's left edge, the rows
 * on the card's.
 */
export function SectionCard({ id, title, aside, children }: SectionCardProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={s["section"]}>
      <SectionHead id={`${id}-heading`} title={title} aside={aside} />
      <div className={s["group"]}>{children}</div>
    </section>
  );
}

interface SettingsRowProps {
  className?: string;
  children: ReactNode;
}

/** A row on a card that is not a label, a value and an action. */
export function SettingsRow({ className, children }: SettingsRowProps) {
  return <div className={cn(s["block"], className)}>{children}</div>;
}

/**
 * One line of settings, in three columns that line up down the card: what it
 * is, what it says now, and its one action or switch at the right.
 */
export function SettingsLine({
  name,
  says,
  wide = false,
  children,
}: {
  name: ReactNode;
  says?: ReactNode;
  /** A control too wide to sit beside the words on a phone goes under them. */
  wide?: boolean;
  /** The action, or a switch. */
  children?: ReactNode;
}) {
  return (
    <div className={s["row"]} data-wide={wide ? "" : undefined}>
      <p className={s["name"]}>{name}</p>
      <div className={s["says"]}>{says}</div>
      <div className={s["act"]}>{children}</div>
    </div>
  );
}

/** What opens under a line while it is being changed, on the same card. */
export function SettingsUnder({ children }: { children: ReactNode }) {
  return (
    <div data-under className={s["under"]}>
      {children}
    </div>
  );
}

/** A form field: its label in the name column, then the well. */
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
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3 w-64 max-w-full" />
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
    />
  );
}

interface SettingsInlineActionProps {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

/**
 * Every row's action, in the one style rows use: the quiet button. Even
 * deleting the account: the sheet it opens is where the danger is said.
 */
export function SettingsInlineAction({
  children,
  onClick,
  disabled,
}: SettingsInlineActionProps) {
  return (
    <Button
      type="button"
      variant="move-quiet"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  );
}
