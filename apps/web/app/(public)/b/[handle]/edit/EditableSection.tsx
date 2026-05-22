"use client";

import { Eye, EyeOff, GripVertical, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Badge, Button, Card, CardMeta } from "@/components/ui-next";

interface EditableSectionProps {
  id: string;
  label: string;
  visible: boolean;
  onToggleVisibility: () => void;
  children: ReactNode;
  isEmpty?: boolean;
  disabled?: boolean;
}

export function EditableSection({
  id,
  label,
  visible,
  onToggleVisibility,
  children,
  isEmpty = false,
  disabled = false,
}: EditableSectionProps) {
  const [isHovered, setIsHovered] = useState(false);

  if (disabled) {
    if (!visible) {
      return null;
    }
    return <div>{children}</div>;
  }

  // Hidden section — show ghosted placeholder
  if (!visible) {
    return (
      <div
        className="relative group opacity-30 hover:opacity-50 transition-opacity"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        data-section-id={id}
      >
        <Card
          variant="note"
          padding="sm"
          className="flex items-center gap-2 border-dashed bg-background"
        >
          <GripVertical
            size={14}
            strokeWidth={1.5}
            className="text-foreground-secondary/40 cursor-grab shrink-0"
          />
          <span className="text-xs text-foreground-secondary line-through flex-1">
            {label}
          </span>
          <Badge variant="secondary" appearance="ghost" size="xs">
            Hidden from visitors
          </Badge>
          <Button
            type="button"
            onClick={onToggleVisibility}
            variant="ghost"
            size="icon-sm"
            className="size-7 text-foreground-secondary/50"
            aria-label={`Show ${label}`}
          >
            <EyeOff strokeWidth={1.5} />
          </Button>
        </Card>
      </div>
    );
  }

  // Empty section — show add CTA
  if (isEmpty) {
    return (
      <div
        className="relative group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        data-section-id={id}
      >
        {isHovered && (
          <div className="absolute -top-5 left-0 right-0 flex items-center justify-between">
            <CardMeta className="text-[10px] text-foreground-tertiary">
              {label}
            </CardMeta>
            <Button
              type="button"
              onClick={onToggleVisibility}
              variant="ghost"
              size="icon-sm"
              className="size-6 text-foreground-secondary/40"
              aria-label={`Hide ${label}`}
            >
              <Eye strokeWidth={1.5} />
            </Button>
          </div>
        )}
        <Card
          variant="note"
          padding="sm"
          className="flex items-center gap-3 border-dashed border-border/60 bg-background py-6 text-center"
        >
          <GripVertical
            size={14}
            strokeWidth={1.5}
            className="text-foreground-secondary/30 cursor-grab shrink-0"
          />
          <div className="flex-1 flex items-center justify-center gap-2 text-foreground-secondary/40">
            <Plus size={14} strokeWidth={1.5} />
            <span className="text-xs">Add {label.toLowerCase()}</span>
          </div>
        </Card>
      </div>
    );
  }

  // Visible section with content
  return (
    <div
      className="relative group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      data-section-id={id}
    >
      {/* Hover controls */}
      {isHovered && (
        <>
          {/* Section label + visibility toggle */}
          <div className="absolute -top-5 left-0 right-0 flex items-center justify-between">
            <CardMeta className="text-[10px] text-foreground-tertiary">
              {label}
            </CardMeta>
            <Button
              type="button"
              onClick={onToggleVisibility}
              variant="ghost"
              size="icon-sm"
              className="size-6 text-foreground-secondary/40"
              aria-label={`Hide ${label}`}
            >
              <Eye strokeWidth={1.5} />
            </Button>
          </div>
          {/* Drag handle */}
          <div className="absolute -left-7 top-1/2 -translate-y-1/2 text-foreground-secondary/30 cursor-grab">
            <GripVertical size={16} strokeWidth={1.5} />
          </div>
          {/* Hover border */}
          <div className="pointer-events-none absolute inset-0 -m-2 rounded-card border border-dashed border-border" />
        </>
      )}

      {children}
    </div>
  );
}
