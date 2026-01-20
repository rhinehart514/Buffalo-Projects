"use client";

import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import {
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
import type { ComponentType, DraggableComponent } from "@/types";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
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
};

interface DraggablePaletteItemProps {
  component: DraggableComponent;
}

function DraggablePaletteItem({ component }: DraggablePaletteItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${component.id}`,
    data: {
      type: "palette-item",
      component,
    },
  });

  const Icon = ICON_MAP[component.icon] || Type;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg border border-gray-200 bg-white cursor-grab",
        "hover:border-gray-300 hover:shadow-sm transition-all",
        isDragging && "opacity-50 cursor-grabbing",
      )}
    >
      <div className="flex-shrink-0 w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center">
        <Icon className="w-4 h-4 text-gray-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900">{component.label}</p>
        <p className="text-xs text-gray-500 truncate">
          {component.description}
        </p>
      </div>
    </div>
  );
}

const COMPONENTS: DraggableComponent[] = [
  {
    id: "text",
    type: "text" as ComponentType,
    label: "Text Input",
    icon: "Type",
    description: "Single line text input",
    defaultConfig: { placeholder: "Enter text...", width: "full" },
  },
  {
    id: "textarea",
    type: "textarea" as ComponentType,
    label: "Text Area",
    icon: "AlignLeft",
    description: "Multi-line text input",
    defaultConfig: { placeholder: "Enter details...", rows: 4, width: "full" },
  },
  {
    id: "number",
    type: "number" as ComponentType,
    label: "Number",
    icon: "Hash",
    description: "Numeric input with optional range",
    defaultConfig: { min: 0, step: 1, width: "half" },
  },
  {
    id: "select",
    type: "select" as ComponentType,
    label: "Dropdown",
    icon: "ChevronDown",
    description: "Select from predefined options",
    defaultConfig: { options: [], width: "half" },
  },
  {
    id: "slider",
    type: "slider" as ComponentType,
    label: "Slider",
    icon: "Sliders",
    description: "Visual range selector",
    defaultConfig: { min: 0, max: 100, step: 1, width: "full" },
  },
  {
    id: "checkbox",
    type: "checkbox" as ComponentType,
    label: "Checkbox",
    icon: "CheckSquare",
    description: "Yes/No toggle",
    defaultConfig: { defaultValue: false, width: "half" },
  },
  {
    id: "radio",
    type: "radio" as ComponentType,
    label: "Radio Group",
    icon: "Circle",
    description: "Single selection from options",
    defaultConfig: { options: [], width: "full" },
  },
  {
    id: "formula",
    type: "formula" as ComponentType,
    label: "Formula",
    icon: "Calculator",
    description: "Calculated field based on other inputs",
    defaultConfig: { formula: "", variables: [], width: "full" },
  },
  {
    id: "rich-text",
    type: "rich-text" as ComponentType,
    label: "Rich Text",
    icon: "FileText",
    description: "Formatted text editor",
    defaultConfig: { rows: 6, width: "full" },
  },
  {
    id: "file-upload",
    type: "file-upload" as ComponentType,
    label: "File Upload",
    icon: "Upload",
    description: "Document or image upload",
    defaultConfig: { accept: ".pdf,.doc,.docx,.png,.jpg", width: "full" },
  },
  {
    id: "date",
    type: "date" as ComponentType,
    label: "Date Picker",
    icon: "Calendar",
    description: "Date selection",
    defaultConfig: { width: "half" },
  },
  {
    id: "url",
    type: "url" as ComponentType,
    label: "URL Input",
    icon: "Link",
    description: "Website link input",
    defaultConfig: { placeholder: "https://...", width: "full" },
  },
  {
    id: "canvas-block",
    type: "canvas-block" as ComponentType,
    label: "Canvas Block",
    icon: "Grid3X3",
    description: "Visual canvas section",
    defaultConfig: { width: "full" },
  },
];

interface ComponentPaletteProps {
  className?: string;
}

export function ComponentPalette({ className }: ComponentPaletteProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Components</h3>
      <div className="space-y-2">
        {COMPONENTS.map((component) => (
          <DraggablePaletteItem key={component.id} component={component} />
        ))}
      </div>
    </div>
  );
}

export { COMPONENTS };
