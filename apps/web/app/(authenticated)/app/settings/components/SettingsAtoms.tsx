"use client";

import type { ReactNode } from "react";

import type { SettingsSectionId } from "./SettingsSidenav";

import { Surface, Switch as ToggleSwitch } from "@/components/ui-next";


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
        className={`text-[16px] font-semibold font-[family-name:var(--font-geist)] ${
          danger ? "text-destructive" : "text-foreground"
        }`}
      >
        {title}
      </h2>
      <div className="mt-4 space-y-3">{children}</div>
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
    <div
      className={`rounded-panel border border-divider bg-background p-4 ${className ?? ""}`}
    >
      {children}
    </div>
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
    <SettingsRow className="flex items-start justify-between gap-6">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-foreground">{label}</p>
        <p className="mt-1 text-[12px] text-foreground-secondary">
          {description}
        </p>
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} label={label} />
    </SettingsRow>
  );
}

// ─── GlassInput ──────────────────────────────────────────────────────

interface GlassInputProps {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}

export function GlassInput({
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: GlassInputProps) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40 disabled:opacity-60"
    />
  );
}
