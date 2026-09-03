"use client";

import type { ReactNode } from "react";

import type { SettingsSectionId } from "./SettingsSidenav";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Surface } from "@/components/ui/Surface";
import { Switch as ToggleSwitch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils";

// ─── SectionCard ─────────────────────────────────────────────────────

interface SectionCardProps {
  id: SettingsSectionId;
  title: string;
  danger?: boolean;
  children: ReactNode;
}

export function SectionCard({ id, title, danger, children }: SectionCardProps) {
  return (
    <Surface
      as="section"
      id={id}
      aria-labelledby={`${id}-heading`}
      variant="panel"
      radius="lg"
      padding="xl"
      className={
        danger ? "border-destructive/30 bg-destructive-muted/10" : undefined
      }
    >
      <h2
        id={`${id}-heading`}
        className={`text-base font-semibold font-sans ${
          danger ? "text-destructive" : "text-foreground"
        }`}
      >
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-3 font-sans">{children}</div>
    </Surface>
  );
}

// ─── SettingsRow ─────────────────────────────────────────────────────

interface SettingsRowProps {
  className?: string;
  children: ReactNode;
}

export function SettingsRow({ className, children }: SettingsRowProps) {
  return (
    <Card
      variant="minimal"
      padding="sm"
      radius="md"
      className={cn("bg-background", className)}
    >
      {children}
    </Card>
  );
}

// ─── ToggleRow ───────────────────────────────────────────────────────

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: ToggleRowProps) {
  return (
    <SettingsRow className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mt-1 text-xs leading-5 text-foreground-secondary">
          {description}
        </p>
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} label={label} />
    </SettingsRow>
  );
}

// ─── SettingsInput ───────────────────────────────────────────────────

interface SettingsInputProps {
  id: string;
  ariaLabel?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}

export function SettingsInput({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: SettingsInputProps) {
  return (
    <Input
      id={id}
      aria-label={ariaLabel}
      type={type}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 px-3 py-0 text-sm font-sans"
    />
  );
}

// ─── SettingsInlineAction ────────────────────────────────────────────

interface SettingsInlineActionProps {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export function SettingsInlineAction({
  children,
  onClick,
  disabled,
}: SettingsInlineActionProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      disabled={disabled}
      className="min-h-8 px-1 py-0 text-sm hover:bg-transparent pointer-coarse:min-h-11"
    >
      {children}
    </Button>
  );
}
