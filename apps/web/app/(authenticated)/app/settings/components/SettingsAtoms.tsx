"use client";

import type { ReactNode } from "react";

import type { SettingsSectionId } from "./SettingsNavigation";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  id: SettingsSectionId;
  title: string;
  danger?: boolean;
  children: ReactNode;
}

export function SectionCard({ id, title, danger, children }: SectionCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 py-8"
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
    </section>
  );
}

interface SettingsRowProps {
  className?: string;
  children: ReactNode;
}

export function SettingsRow({ className, children }: SettingsRowProps) {
  return <div className={cn("py-4", className)}>{children}</div>;
}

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
