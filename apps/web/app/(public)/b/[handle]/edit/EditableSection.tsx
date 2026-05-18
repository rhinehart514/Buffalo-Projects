"use client";

import { Eye, EyeOff, GripVertical, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";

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
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-glass-border bg-background px-4 py-3">
          <GripVertical
            size={14}
            strokeWidth={1.5}
            className="text-foreground-secondary/40 cursor-grab shrink-0"
          />
          <span className="text-xs text-foreground-secondary line-through flex-1">
            {label}
          </span>
          <span className="text-[10px] text-foreground-secondary/60">
            Hidden from visitors
          </span>
          <button
            onClick={onToggleVisibility}
            className="p-1 text-foreground-secondary/50 hover:text-primary transition-colors"
            aria-label={`Show ${label}`}
          >
            <EyeOff size={14} strokeWidth={1.5} />
          </button>
        </div>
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
            <span className="text-[10px] font-mono uppercase tracking-wider text-primary/40">
              {label}
            </span>
            <button
              onClick={onToggleVisibility}
              className="p-0.5 text-foreground-secondary/40 hover:text-primary transition-colors"
              aria-label={`Hide ${label}`}
            >
              <Eye size={12} strokeWidth={1.5} />
            </button>
          </div>
        )}
        <div className="flex items-center gap-3 rounded-lg border border-dashed border-glass-border/60 bg-background px-4 py-6 text-center">
          <GripVertical
            size={14}
            strokeWidth={1.5}
            className="text-foreground-secondary/30 cursor-grab shrink-0"
          />
          <div className="flex-1 flex items-center justify-center gap-2 text-foreground-secondary/40">
            <Plus size={14} strokeWidth={1.5} />
            <span className="text-xs">Add {label.toLowerCase()}</span>
          </div>
        </div>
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
            <span className="text-[10px] font-mono uppercase tracking-wider text-primary/40">
              {label}
            </span>
            <button
              onClick={onToggleVisibility}
              className="p-0.5 text-foreground-secondary/40 hover:text-primary transition-colors"
              aria-label={`Hide ${label}`}
            >
              <Eye size={12} strokeWidth={1.5} />
            </button>
          </div>
          {/* Drag handle */}
          <div className="absolute -left-7 top-1/2 -translate-y-1/2 text-foreground-secondary/30 cursor-grab">
            <GripVertical size={16} strokeWidth={1.5} />
          </div>
          {/* Hover border */}
          <div className="absolute inset-0 -m-2 rounded-lg border border-dashed border-primary/15 pointer-events-none" />
        </>
      )}

      {children}
    </div>
  );
}
