"use client";

import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";
import {
  GripVertical,
  Trash2,
  Settings,
  Type,
  AlignLeft,
  Hash,
  ChevronDown,
  Sliders,
  CheckSquare,
  Circle,
  Calculator,
  FileText,
  Upload,
  Calendar,
  Link,
  Grid3X3,
} from "lucide-react";
import { Button } from "@/components/ui";
import type { ToolComponent, ComponentType } from "@/types";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  text: Type,
  textarea: AlignLeft,
  number: Hash,
  select: ChevronDown,
  slider: Sliders,
  checkbox: CheckSquare,
  radio: Circle,
  formula: Calculator,
  "rich-text": FileText,
  "file-upload": Upload,
  date: Calendar,
  url: Link,
  "canvas-block": Grid3X3,
};

interface BuilderComponentProps {
  component: ToolComponent;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  isSelected: boolean;
}

function BuilderComponent({
  component,
  onSelect,
  onDelete,
  isSelected,
}: BuilderComponentProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: component.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const Icon = ICON_MAP[component.type] || Type;
  const config =
    typeof component.config === "string"
      ? JSON.parse(component.config)
      : component.config;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative flex items-start gap-2 p-4 rounded-lg border bg-white transition-all",
        isSelected
          ? "border-gray-900 ring-1 ring-gray-900"
          : "border-gray-200 hover:border-gray-300",
        isDragging && "opacity-50 shadow-lg",
      )}
      onClick={() => onSelect(component.id)}
    >
      <button
        className="flex-shrink-0 p-1 cursor-grab hover:bg-gray-100 rounded"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="w-4 h-4 text-gray-400" />
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <Icon className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-900">
            {component.label}
          </span>
          {component.required && (
            <span className="text-xs text-red-500">*</span>
          )}
        </div>

        {/* Component Preview */}
        <div className="mt-2">
          {component.type === "text" && (
            <div className="h-9 rounded-md border border-gray-200 bg-gray-50 px-3 flex items-center text-sm text-gray-400">
              {config.placeholder || "Text input..."}
            </div>
          )}
          {component.type === "textarea" && (
            <div
              className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-400"
              style={{ minHeight: `${(config.rows || 4) * 24}px` }}
            >
              {config.placeholder || "Text area..."}
            </div>
          )}
          {component.type === "number" && (
            <div className="h-9 w-32 rounded-md border border-gray-200 bg-gray-50 px-3 flex items-center text-sm text-gray-400">
              0
            </div>
          )}
          {component.type === "select" && (
            <div className="h-9 w-48 rounded-md border border-gray-200 bg-gray-50 px-3 flex items-center justify-between text-sm text-gray-400">
              <span>Select...</span>
              <ChevronDown className="w-4 h-4" />
            </div>
          )}
          {component.type === "slider" && (
            <div className="flex items-center gap-4">
              <div className="flex-1 h-2 rounded-full bg-gray-200">
                <div className="h-full w-1/2 rounded-full bg-gray-400" />
              </div>
              <span className="text-sm text-gray-500">50</span>
            </div>
          )}
          {component.type === "checkbox" && (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border border-gray-300 bg-gray-50" />
              <span className="text-sm text-gray-500">Checkbox option</span>
            </div>
          )}
          {component.type === "formula" && (
            <div className="h-9 rounded-md border border-gray-200 bg-blue-50 px-3 flex items-center text-sm text-blue-600 font-mono">
              = {config.formula || "formula"}
            </div>
          )}
          {component.type === "canvas-block" && (
            <div className="h-24 rounded-md border-2 border-dashed border-gray-300 bg-gray-50 flex items-center justify-center text-sm text-gray-400">
              Canvas Block
            </div>
          )}
        </div>
      </div>

      <div className="flex-shrink-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(component.id);
          }}
        >
          <Settings className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(component.id);
          }}
        >
          <Trash2 className="w-4 h-4 text-red-500" />
        </Button>
      </div>
    </div>
  );
}

interface BuilderCanvasProps {
  components: ToolComponent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  className?: string;
}

export function BuilderCanvas({
  components,
  selectedId,
  onSelect,
  onDelete,
  className,
}: BuilderCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: "builder-canvas",
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-h-[400px] rounded-xl border-2 border-dashed p-4 transition-colors",
        isOver ? "border-gray-400 bg-gray-50" : "border-gray-200 bg-white",
        className,
      )}
    >
      {components.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center py-12">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
            <Grid3X3 className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-1">
            Start Building Your Tool
          </h3>
          <p className="text-sm text-gray-500 max-w-sm">
            Drag components from the left panel and drop them here to build your
            custom tool for students.
          </p>
        </div>
      ) : (
        <SortableContext
          items={components.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3">
            {components.map((component) => (
              <BuilderComponent
                key={component.id}
                component={component}
                onSelect={onSelect}
                onDelete={onDelete}
                isSelected={selectedId === component.id}
              />
            ))}
          </div>
        </SortableContext>
      )}
    </div>
  );
}
