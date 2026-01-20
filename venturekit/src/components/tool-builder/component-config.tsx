"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  Input,
  Textarea,
  Select,
  Slider,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { Plus, X, GripVertical } from "lucide-react";
import type {
  ToolComponent,
  ComponentConfig,
  SelectOption,
  FormulaVariable,
} from "@/types";

interface ComponentConfigPanelProps {
  component: ToolComponent | null;
  onUpdate: (id: string, updates: Partial<ToolComponent>) => void;
  className?: string;
}

export function ComponentConfigPanel({
  component,
  onUpdate,
  className,
}: ComponentConfigPanelProps) {
  if (!component) {
    return (
      <div className={cn("p-4 text-center text-gray-500", className)}>
        <p className="text-sm">Select a component to configure it</p>
      </div>
    );
  }

  const config: ComponentConfig =
    typeof component.config === "string"
      ? JSON.parse(component.config)
      : component.config || {};

  const updateConfig = (updates: Partial<ComponentConfig>) => {
    onUpdate(component.id, {
      config: JSON.stringify({ ...config, ...updates }),
    });
  };

  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-sm font-semibold text-gray-900 mb-4">
          Component Settings
        </h3>

        {/* Basic Settings */}
        <div className="space-y-4">
          <Input
            label="Label"
            value={component.label}
            onChange={(e) => onUpdate(component.id, { label: e.target.value })}
            placeholder="Field label"
          />

          <Input
            label="Field Name"
            value={component.name}
            onChange={(e) => onUpdate(component.id, { name: e.target.value })}
            placeholder="field_name"
            helpText="Used as the key when saving data"
          />

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="required"
              checked={component.required}
              onChange={(e) =>
                onUpdate(component.id, { required: e.target.checked })
              }
              className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
            />
            <label htmlFor="required" className="text-sm text-gray-700">
              Required field
            </label>
          </div>
        </div>
      </div>

      {/* Type-specific settings */}
      <div className="border-t pt-6">
        <h4 className="text-sm font-medium text-gray-700 mb-4">
          Field Options
        </h4>

        {/* Text & Textarea */}
        {(component.type === "text" ||
          component.type === "textarea" ||
          component.type === "url") && (
          <div className="space-y-4">
            <Input
              label="Placeholder"
              value={config.placeholder || ""}
              onChange={(e) => updateConfig({ placeholder: e.target.value })}
              placeholder="Enter placeholder text..."
            />
            <Textarea
              label="Help Text"
              value={config.helpText || ""}
              onChange={(e) => updateConfig({ helpText: e.target.value })}
              placeholder="Additional guidance for students..."
              rows={2}
            />
            {component.type === "textarea" && (
              <Input
                label="Rows"
                type="number"
                value={config.rows || 4}
                onChange={(e) => updateConfig({ rows: Number(e.target.value) })}
                min={2}
                max={20}
              />
            )}
          </div>
        )}

        {/* Number */}
        {component.type === "number" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Min"
                type="number"
                value={config.min ?? ""}
                onChange={(e) =>
                  updateConfig({
                    min: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
              <Input
                label="Max"
                type="number"
                value={config.max ?? ""}
                onChange={(e) =>
                  updateConfig({
                    max: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
              <Input
                label="Step"
                type="number"
                value={config.step || 1}
                onChange={(e) => updateConfig({ step: Number(e.target.value) })}
                min={0.01}
                step={0.01}
              />
            </div>
            <Input
              label="Default Value"
              type="number"
              value={(config.defaultValue as number) ?? ""}
              onChange={(e) =>
                updateConfig({
                  defaultValue: e.target.value
                    ? Number(e.target.value)
                    : undefined,
                })
              }
            />
          </div>
        )}

        {/* Slider */}
        {component.type === "slider" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Min"
                type="number"
                value={config.min ?? 0}
                onChange={(e) => updateConfig({ min: Number(e.target.value) })}
              />
              <Input
                label="Max"
                type="number"
                value={config.max ?? 100}
                onChange={(e) => updateConfig({ max: Number(e.target.value) })}
              />
              <Input
                label="Step"
                type="number"
                value={config.step || 1}
                onChange={(e) => updateConfig({ step: Number(e.target.value) })}
              />
            </div>
            <Input
              label="Default Value"
              type="number"
              value={(config.defaultValue as number) ?? config.min ?? 0}
              onChange={(e) =>
                updateConfig({ defaultValue: Number(e.target.value) })
              }
            />
          </div>
        )}

        {/* Select & Radio */}
        {(component.type === "select" || component.type === "radio") && (
          <OptionsEditor
            options={config.options || []}
            onChange={(options) => updateConfig({ options })}
          />
        )}

        {/* Formula */}
        {component.type === "formula" && (
          <FormulaEditor
            formula={config.formula || ""}
            variables={config.variables || []}
            onFormulaChange={(formula) => updateConfig({ formula })}
            onVariablesChange={(variables) => updateConfig({ variables })}
          />
        )}

        {/* File Upload */}
        {component.type === "file-upload" && (
          <div className="space-y-4">
            <Input
              label="Accepted File Types"
              value={config.accept || ".pdf,.doc,.docx,.png,.jpg"}
              onChange={(e) => updateConfig({ accept: e.target.value })}
              helpText="Comma-separated file extensions"
            />
          </div>
        )}
      </div>

      {/* Width Setting */}
      <div className="border-t pt-6">
        <Select
          label="Field Width"
          value={config.width || "full"}
          onChange={(value) =>
            updateConfig({ width: value as "full" | "half" | "third" })
          }
          options={[
            { value: "full", label: "Full Width" },
            { value: "half", label: "Half Width" },
            { value: "third", label: "One Third" },
          ]}
        />
      </div>
    </div>
  );
}

// Options Editor for Select/Radio
interface OptionsEditorProps {
  options: SelectOption[];
  onChange: (options: SelectOption[]) => void;
}

function OptionsEditor({ options, onChange }: OptionsEditorProps) {
  const [newOption, setNewOption] = useState({ value: "", label: "" });

  const addOption = () => {
    if (newOption.label.trim()) {
      const value =
        newOption.value.trim() ||
        newOption.label.toLowerCase().replace(/\s+/g, "_");
      onChange([...options, { value, label: newOption.label.trim() }]);
      setNewOption({ value: "", label: "" });
    }
  };

  const removeOption = (index: number) => {
    onChange(options.filter((_, i) => i !== index));
  };

  const updateOption = (index: number, updates: Partial<SelectOption>) => {
    onChange(
      options.map((opt, i) => (i === index ? { ...opt, ...updates } : opt)),
    );
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-gray-700">Options</label>

      {options.map((option, index) => (
        <div key={index} className="flex items-center gap-2">
          <GripVertical className="w-4 h-4 text-gray-400 cursor-grab" />
          <Input
            value={option.label}
            onChange={(e) => updateOption(index, { label: e.target.value })}
            placeholder="Option label"
            className="flex-1"
          />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => removeOption(index)}
          >
            <X className="w-4 h-4 text-gray-400" />
          </Button>
        </div>
      ))}

      <div className="flex items-center gap-2">
        <div className="w-4" />
        <Input
          value={newOption.label}
          onChange={(e) =>
            setNewOption({ ...newOption, label: e.target.value })
          }
          placeholder="Add new option..."
          className="flex-1"
          onKeyDown={(e) => e.key === "Enter" && addOption()}
        />
        <Button variant="outline" size="icon-sm" onClick={addOption}>
          <Plus className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// Formula Editor
interface FormulaEditorProps {
  formula: string;
  variables: FormulaVariable[];
  onFormulaChange: (formula: string) => void;
  onVariablesChange: (variables: FormulaVariable[]) => void;
}

function FormulaEditor({
  formula,
  variables,
  onFormulaChange,
  onVariablesChange,
}: FormulaEditorProps) {
  const [newVar, setNewVar] = useState({
    name: "",
    label: "",
    type: "number" as FormulaVariable["type"],
  });

  const addVariable = () => {
    if (newVar.name.trim() && newVar.label.trim()) {
      onVariablesChange([
        ...variables,
        {
          id: `var_${Date.now()}`,
          name: newVar.name.trim(),
          label: newVar.label.trim(),
          type: newVar.type,
        },
      ]);
      setNewVar({ name: "", label: "", type: "number" });
    }
  };

  const removeVariable = (id: string) => {
    onVariablesChange(variables.filter((v) => v.id !== id));
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Formula Expression
        </label>
        <Input
          value={formula}
          onChange={(e) => onFormulaChange(e.target.value)}
          placeholder="e.g., price * quantity * (1 - discount)"
          className="font-mono text-sm"
        />
        <p className="mt-1 text-xs text-gray-500">
          Use variable names and math operators (+, -, *, /, parentheses)
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Variables
        </label>
        {variables.map((variable) => (
          <div key={variable.id} className="flex items-center gap-2 mb-2">
            <code className="px-2 py-1 bg-gray-100 rounded text-sm font-mono">
              {variable.name}
            </code>
            <span className="text-sm text-gray-500">{variable.label}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => removeVariable(variable.id)}
              className="ml-auto"
            >
              <X className="w-4 h-4 text-gray-400" />
            </Button>
          </div>
        ))}

        <div className="flex items-center gap-2 mt-2">
          <Input
            value={newVar.name}
            onChange={(e) => setNewVar({ ...newVar, name: e.target.value })}
            placeholder="variable_name"
            className="flex-1 font-mono text-sm"
          />
          <Input
            value={newVar.label}
            onChange={(e) => setNewVar({ ...newVar, label: e.target.value })}
            placeholder="Display Label"
            className="flex-1"
          />
          <Button variant="outline" size="icon-sm" onClick={addVariable}>
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
