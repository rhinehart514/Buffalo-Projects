"use client";

import type { ReactNode } from "react";

import type { SettingsSectionId } from "./SettingsNavigation";

import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import fi from "@/profile/Instrument.module.css";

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
      className="scroll-mt-24 py-4"
      data-tone={danger ? "danger" : undefined}
    >
      {/* The tab above already names the section. */}
      <h2 id={`${id}-heading`} className={fi["srOnly"]}>
        {title}
      </h2>
      <div className="flex flex-col gap-1 font-sans">{children}</div>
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
      className={`h-10 px-3 py-0 font-sans ${fi["setName"]}`}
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
    <button
      type="button"
      className={fi["quiet"]}
      data-size="small"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
