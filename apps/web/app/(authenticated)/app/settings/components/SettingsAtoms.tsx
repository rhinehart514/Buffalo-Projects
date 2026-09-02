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
        className={`text-[16px] font-semibold font-[family-name:var(--font-geist)] ${
          danger ? "text-destructive" : "text-foreground"
        }`}
      >
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-3">{children}</div>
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
      className="h-10 px-3 py-0 text-[14px]"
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
      className="h-auto px-0 py-0 text-[13px] hover:bg-transparent"
    >
      {children}
    </Button>
  );
}
