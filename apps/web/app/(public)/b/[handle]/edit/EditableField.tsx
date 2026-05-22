"use client";

import { Pencil, Plus } from "lucide-react";
import {
  type KeyboardEvent,
  type FocusEvent,
  type Ref,
  useCallback,
  useRef,
  useState,
  useEffect,
} from "react";

interface EditableFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  as?: "h1" | "p" | "span";
  className?: string;
  multiline?: boolean;
  maxLength?: number;
  disabled?: boolean;
}

export function EditableField({
  value,
  onChange,
  placeholder = "Click to add...",
  as: Tag = "p",
  className = "",
  multiline = false,
  maxLength = 500,
  disabled = false,
}: EditableFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const editRef = useRef<HTMLDivElement>(null);
  const originalValue = useRef(value);

  // Sync value into contentEditable when not editing
  useEffect(() => {
    if (!isEditing && editRef.current) {
      editRef.current.textContent = value;
    }
  }, [value, isEditing]);

  const startEditing = useCallback(() => {
    if (disabled) {
      return;
    }
    setIsEditing(true);
    originalValue.current = value;
    // Focus at end of content after render
    window.requestAnimationFrame(() => {
      if (editRef.current) {
        editRef.current.focus();
        // Move cursor to end
        const range = document.createRange();
        const sel = window.getSelection();
        range.selectNodeContents(editRef.current);
        range.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    });
  }, [disabled, value]);

  const finishEditing = useCallback(() => {
    if (!editRef.current) {
      return;
    }
    const newValue = (editRef.current.textContent ?? "").slice(0, maxLength);
    setIsEditing(false);
    if (newValue !== originalValue.current) {
      onChange(newValue);
    }
  }, [onChange, maxLength]);

  const cancelEditing = useCallback(() => {
    if (editRef.current) {
      editRef.current.textContent = originalValue.current;
    }
    setIsEditing(false);
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cancelEditing();
      }
      if (e.key === "Enter" && !multiline) {
        e.preventDefault();
        finishEditing();
      }
      // Enforce maxLength
      if (
        maxLength &&
        editRef.current &&
        (editRef.current.textContent?.length ?? 0) >= maxLength &&
        ![
          "Backspace",
          "Delete",
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
        ].includes(e.key) &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
      }
    },
    [multiline, finishEditing, cancelEditing, maxLength],
  );

  const handleBlur = useCallback(
    (e: FocusEvent) => {
      // Don't finish if clicking within the same field
      if (editRef.current?.contains(e.relatedTarget as Node)) {
        return;
      }
      finishEditing();
    },
    [finishEditing],
  );

  const isEmpty = !value || value.trim() === "";

  return (
    <div
      className="group relative"
      onMouseEnter={() => !disabled && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Edit indicator */}
      {!disabled && isHovered && !isEditing && (
        <div className="absolute -left-7 top-1/2 -translate-y-1/2 text-foreground-tertiary pointer-events-none">
          {isEmpty ? (
            <Plus size={14} strokeWidth={1.5} />
          ) : (
            <Pencil size={14} strokeWidth={1.5} />
          )}
        </div>
      )}

      {/* The editable element */}
      <Tag
        ref={editRef as Ref<HTMLHeadingElement & HTMLParagraphElement>}
        contentEditable={isEditing}
        suppressContentEditableWarning
        onClick={startEditing}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        className={`
          ${className}
          ${!disabled ? "cursor-text" : ""}
          ${isEditing ? "outline-none ring-1 ring-border-hover rounded-md px-1 -mx-1" : ""}
          ${!disabled && isHovered && !isEditing ? "ring-1 ring-border ring-dashed rounded-md px-1 -mx-1" : ""}
          ${isEmpty && !isEditing ? "text-foreground-secondary/40 italic" : ""}
          transition-shadow duration-150
        `}
        role={!disabled ? "textbox" : undefined}
        tabIndex={!disabled ? 0 : undefined}
        aria-label={placeholder}
        onFocus={() => {
          if (!disabled && !isEditing) {
            startEditing();
          }
        }}
      >
        {isEmpty && !isEditing ? placeholder : undefined}
      </Tag>
    </div>
  );
}
