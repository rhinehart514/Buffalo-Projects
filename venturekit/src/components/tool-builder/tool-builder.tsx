"use client";

import { useState, useCallback } from "react";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { v4 as uuidv4 } from "uuid";
import { cn } from "@/lib/utils";
import { ComponentPalette, COMPONENTS } from "./component-palette";
import { BuilderCanvas } from "./builder-canvas";
import { ComponentConfigPanel } from "./component-config";
import {
  Input,
  Textarea,
  Select,
  Button,
  Card,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui";
import { Save, Eye, Settings, Layers, FileText } from "lucide-react";
import type { ToolComponent, ToolType, DraggableComponent } from "@/types";

interface ToolBuilderProps {
  initialTool?: {
    id?: string;
    name: string;
    description?: string;
    instructions?: string;
    type: ToolType;
    components: ToolComponent[];
  };
  onSave: (tool: {
    name: string;
    description?: string;
    instructions?: string;
    type: ToolType;
    components: ToolComponent[];
    schema: string;
  }) => Promise<void>;
  className?: string;
}

export function ToolBuilder({
  initialTool,
  onSave,
  className,
}: ToolBuilderProps) {
  const [name, setName] = useState(initialTool?.name || "");
  const [description, setDescription] = useState(
    initialTool?.description || "",
  );
  const [instructions, setInstructions] = useState(
    initialTool?.instructions || "",
  );
  const [type, setType] = useState<ToolType>(initialTool?.type || "template");
  const [components, setComponents] = useState<ToolComponent[]>(
    initialTool?.components || [],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("builder");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const selectedComponent = components.find((c) => c.id === selectedId) || null;

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveId(null);

      if (!over) return;

      // Handle dropping from palette
      if (active.id.toString().startsWith("palette-")) {
        const dragData = active.data.current as {
          component: DraggableComponent;
        };
        const newComponent: ToolComponent = {
          id: uuidv4(),
          toolId: "",
          type: dragData.component.type,
          name: `field_${Date.now()}`,
          label: dragData.component.label,
          config: JSON.stringify(dragData.component.defaultConfig),
          order: components.length,
          required: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        setComponents((prev) => [...prev, newComponent]);
        setSelectedId(newComponent.id);
        return;
      }

      // Handle reordering existing components
      if (active.id !== over.id) {
        setComponents((items) => {
          const oldIndex = items.findIndex((i) => i.id === active.id);
          const newIndex = items.findIndex((i) => i.id === over.id);
          return arrayMove(items, oldIndex, newIndex).map((item, index) => ({
            ...item,
            order: index,
          }));
        });
      }
    },
    [components.length],
  );

  const handleDeleteComponent = useCallback(
    (id: string) => {
      setComponents((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
    },
    [selectedId],
  );

  const handleUpdateComponent = useCallback(
    (id: string, updates: Partial<ToolComponent>) => {
      setComponents((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, ...updates, updatedAt: new Date() } : c,
        ),
      );
    },
    [],
  );

  const handleSave = async () => {
    if (!name.trim()) {
      alert("Please enter a tool name");
      return;
    }

    setSaving(true);
    try {
      const schema = JSON.stringify({
        version: "1.0",
        type,
        fields: components.map((c) => ({
          id: c.id,
          name: c.name,
          label: c.label,
          type: c.type,
          config:
            typeof c.config === "string" ? JSON.parse(c.config) : c.config,
          order: c.order,
          required: c.required,
        })),
      });

      await onSave({
        name,
        description,
        instructions,
        type,
        components,
        schema,
      });
    } catch (error) {
      console.error("Failed to save tool:", error);
      alert("Failed to save tool. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={cn("h-full flex flex-col", className)}>
      {/* Header */}
      <div className="flex-shrink-0 border-b bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex-1 max-w-xl">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tool Name"
              className="text-lg font-semibold border-0 p-0 h-auto focus:ring-0"
            />
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" disabled>
              <Eye className="w-4 h-4 mr-2" />
              Preview
            </Button>
            <Button onClick={handleSave} loading={saving}>
              <Save className="w-4 h-4 mr-2" />
              Save Tool
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          {/* Left Sidebar - Component Palette */}
          <div className="w-72 flex-shrink-0 border-r bg-gray-50 overflow-y-auto p-4">
            <ComponentPalette />
          </div>

          {/* Center - Builder Canvas */}
          <div className="flex-1 overflow-y-auto p-6 bg-gray-100">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="mb-4">
                <TabsTrigger value="builder">
                  <Layers className="w-4 h-4 mr-2" />
                  Builder
                </TabsTrigger>
                <TabsTrigger value="settings">
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </TabsTrigger>
                <TabsTrigger value="instructions">
                  <FileText className="w-4 h-4 mr-2" />
                  Instructions
                </TabsTrigger>
              </TabsList>

              <TabsContent value="builder">
                <BuilderCanvas
                  components={components}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onDelete={handleDeleteComponent}
                />
              </TabsContent>

              <TabsContent value="settings">
                <Card>
                  <div className="p-6 space-y-4">
                    <Select
                      label="Tool Type"
                      value={type}
                      onChange={(value) => setType(value as ToolType)}
                      options={[
                        { value: "template", label: "Form Template" },
                        { value: "canvas", label: "Visual Canvas" },
                        { value: "calculator", label: "Calculator" },
                        { value: "survey", label: "Survey" },
                        { value: "rubric", label: "Grading Rubric" },
                        { value: "simulator", label: "Simulator" },
                      ]}
                    />
                    <Textarea
                      label="Description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what this tool is for..."
                      rows={3}
                    />
                  </div>
                </Card>
              </TabsContent>

              <TabsContent value="instructions">
                <Card>
                  <div className="p-6">
                    <Textarea
                      label="Instructions for Students"
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Provide guidance on how students should complete this tool..."
                      rows={8}
                      helpText="These instructions will be shown to students when they access this tool."
                    />
                  </div>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Sidebar - Component Config */}
          <div className="w-80 flex-shrink-0 border-l bg-white overflow-y-auto p-4">
            <ComponentConfigPanel
              component={selectedComponent}
              onUpdate={handleUpdateComponent}
            />
          </div>

          {/* Drag Overlay */}
          <DragOverlay>
            {activeId && activeId.toString().startsWith("palette-") && (
              <div className="p-3 bg-white rounded-lg border border-gray-300 shadow-lg opacity-80">
                {COMPONENTS.find((c) => `palette-${c.id}` === activeId)
                  ?.label || "Component"}
              </div>
            )}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
}
