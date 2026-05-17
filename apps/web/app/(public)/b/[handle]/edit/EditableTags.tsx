"use client";

import { Plus, X } from "lucide-react";
import { type KeyboardEvent, useCallback, useRef, useState } from "react";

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
        <span
          key={tag}
          className="group/tag relative rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs text-primary"
        >
          {tag}
          {!disabled && (
            <button
              onClick={() => removeTag(index)}
              className="ml-1 inline-flex opacity-0 group-hover/tag:opacity-100 transition-opacity text-primary/50 hover:text-primary"
              aria-label={`Remove ${tag}`}
            >
              <X size={12} strokeWidth={1.5} />
            </button>
          )}
        </span>
      ))}

      {!disabled && tags.length < maxTags && (
        <>
          {isAdding ? (
            <div className="inline-flex items-center rounded-full border border-primary/30 bg-primary/5 px-3 py-1">
              <input
                ref={inputRef}
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={addTag}
                placeholder="new tag"
                maxLength={30}
                className="bg-transparent text-xs text-primary outline-none w-20 placeholder:text-primary/30"
              />
            </div>
          ) : (
            <button
              onClick={startAdding}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary/20 bg-transparent px-3 py-1 text-xs text-primary/40 hover:text-primary/70 hover:border-primary/40 transition-colors"
              aria-label="Add tag"
            >
              <Plus size={12} strokeWidth={1.5} />
              Add
            </button>
          )}
        </>
      )}
    </div>
  );
}
