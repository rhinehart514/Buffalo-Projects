"use client";

import { IconGripVertical, IconEye, IconEyeOff } from "@tabler/icons-react";
import { Reorder } from "framer-motion";
import { useState, useCallback, useRef, useEffect } from "react";
import { toast } from "sonner";

import {
  PROOF_PAGE_SECTIONS,
  SECTION_LABELS,
  type ProofPageSection,
} from "@/constants/proofPageSections";

interface Props {
  initialOrder?: string[];
  onSave: (order: string[]) => void;
}

export function SectionCustomizer({ initialOrder, onSave }: Props) {
  // Parse initial order, filtering out hidden sections (prefixed with -)
  const defaultOrder = initialOrder ?? [...PROOF_PAGE_SECTIONS];
  const allSections = [...PROOF_PAGE_SECTIONS];

  // Build initial state: ordered visible sections + append any missing sections
  const [items, setItems] = useState<
    Array<{ id: ProofPageSection; visible: boolean }>
  >(() => {
    const result: Array<{ id: ProofPageSection; visible: boolean }> = [];
    const seen = new Set<string>();

    for (const entry of defaultOrder) {
      const hidden = entry.startsWith("-");
      const id = (hidden ? entry.slice(1) : entry) as ProofPageSection;
      if (allSections.includes(id) && !seen.has(id)) {
        result.push({ id, visible: !hidden });
        seen.add(id);
      }
    }

    // Append any sections not in the saved order
    for (const section of allSections) {
      if (!seen.has(section)) {
        result.push({ id: section, visible: true });
        seen.add(section);
      }
    }

    return result;
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback(
    (newItems: typeof items) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        const order = newItems.map((item) =>
          item.visible ? item.id : `-${item.id}`,
        );
        onSave(order);
      }, 500);
    },
    [onSave],
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleReorder = useCallback(
    (newOrder: typeof items) => {
      setItems(newOrder);
      persist(newOrder);
    },
    [persist],
  );

  const toggleVisibility = useCallback(
    (id: ProofPageSection) => {
      setItems((prev) => {
        const next = prev.map((item) =>
          item.id === id ? { ...item, visible: !item.visible } : item,
        );
        persist(next);
        return next;
      });
    },
    [persist],
  );

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Page Layout</h3>
        <button
          onClick={() => {
            const reset = allSections.map((id) => ({ id, visible: true }));
            setItems(reset);
            persist(reset);
            toast.success("Reset to default layout");
          }}
          className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
        >
          Reset
        </button>
      </div>

      {/* Pinned identity */}
      <div className="flex items-center gap-3 rounded-lg bg-secondary/50 px-3 py-2">
        <span className="text-muted-foreground/30">
          <IconGripVertical size={14} />
        </span>
        <span className="text-xs text-muted-foreground flex-1">Identity</span>
        <span className="text-[10px] text-muted-foreground/50">Pinned</span>
      </div>

      {/* Draggable sections */}
      <Reorder.Group
        axis="y"
        values={items}
        onReorder={handleReorder}
        className="space-y-1"
      >
        {items.map((item) => (
          <Reorder.Item
            key={item.id}
            value={item}
            className="flex items-center gap-3 rounded-lg border border-transparent hover:border-border hover:bg-secondary/30 px-3 py-2 cursor-grab active:cursor-grabbing transition-colors"
          >
            <span className="text-muted-foreground/50">
              <IconGripVertical size={14} />
            </span>
            <span
              className={`text-xs flex-1 ${item.visible ? "text-foreground" : "text-muted-foreground/40 line-through"}`}
            >
              {SECTION_LABELS[item.id]}
            </span>
            <button
              onClick={() => toggleVisibility(item.id)}
              className="p-1 text-muted-foreground/50 hover:text-foreground transition-colors"
              aria-label={
                item.visible
                  ? `Hide ${SECTION_LABELS[item.id]}`
                  : `Show ${SECTION_LABELS[item.id]}`
              }
            >
              {item.visible ? <IconEye size={14} /> : <IconEyeOff size={14} />}
            </button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
    </div>
  );
}
