"use client";

import { Plus, X } from "lucide-react";
import { type KeyboardEvent, useCallback, useRef, useState } from "react";

import { Badge, BadgeButton, Button, Input } from "@/components/ui-next";

interface EditableTagsProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  maxTags?: number;
  disabled?: boolean;
}

export function EditableTags({
  tags,
  onChange,
  maxTags = 10,
  disabled = false,
}: EditableTagsProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTag, setNewTag] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const removeTag = useCallback(
    (index: number) => {
      if (disabled) {
        return;
      }
      onChange(tags.filter((_, i) => i !== index));
    },
    [tags, onChange, disabled],
  );

  const addTag = useCallback(() => {
    const trimmed = newTag.trim().toLowerCase();
    if (!trimmed || tags.includes(trimmed) || tags.length >= maxTags) {
      setNewTag("");
      setIsAdding(false);
      return;
    }
    onChange([...tags, trimmed]);
    setNewTag("");
    setIsAdding(false);
  }, [newTag, tags, onChange, maxTags]);

  const startAdding = useCallback(() => {
    if (disabled || tags.length >= maxTags) {
      return;
    }
    setIsAdding(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, [disabled, tags.length, maxTags]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addTag();
      }
      if (e.key === "Escape") {
        setNewTag("");
        setIsAdding(false);
      }
    },
    [addTag],
  );

  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag, index) => (
        <Badge
          key={tag}
          variant="secondary"
          appearance="light"
          size="lg"
          shape="circle"
        >
          {tag}
          {!disabled && (
            <BadgeButton
              type="button"
              onClick={() => removeTag(index)}
              aria-label={`Remove ${tag}`}
            >
              <X />
            </BadgeButton>
          )}
        </Badge>
      ))}

      {!disabled && tags.length < maxTags && (
        <>
          {isAdding ? (
            <Input
              ref={inputRef}
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={addTag}
              placeholder="new tag"
              maxLength={30}
              containerClassName="w-24"
              className="h-7 w-24 rounded-badge px-3 py-0 text-xs"
            />
          ) : (
            <Button
              type="button"
              onClick={startAdding}
              variant="secondary"
              size="xs"
              className="h-6 border-dashed bg-transparent text-xs text-foreground-secondary"
              aria-label="Add tag"
            >
              <Plus strokeWidth={1.5} />
              Add
            </Button>
          )}
        </>
      )}
    </div>
  );
}
