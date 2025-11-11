"use client";
/* eslint-disable @typescript-eslint/no-misused-promises, @typescript-eslint/no-floating-promises, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, no-alert, no-undef, no-console, no-case-declarations */

import { X, Save, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button, Input, Card, CardContent } from "@/components/unified";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { BUFFALO_BRAND } from "@/tokens/brand";
import type { Workspace, ProjectStage } from "@/types";

interface QuickEditProjectModalProps {
  workspace: Workspace;
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
}

const STAGES = [
  { value: "idea", label: "Idea" },
  { value: "research", label: "Research" },
  { value: "planning", label: "Planning" },
  { value: "building", label: "Building" },
  { value: "testing", label: "Testing" },
  { value: "launching", label: "Launching" },
  { value: "scaling", label: "Scaling" },
];

export function QuickEditProjectModal({
  workspace,
  isOpen,
  onClose,
  onSave,
}: QuickEditProjectModalProps) {
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    projectName: workspace.projectName,
    oneLiner: workspace.oneLiner || "",
    description: workspace.description || "",
    stage: workspace.stage || "idea",
    tags: workspace.tags?.join(", ") || "",
  });

  const handleSave = async () => {
    try {
      setSaving(true);

      const updates: Partial<Workspace> = {
        projectName: formData.projectName,
        oneLiner: formData.oneLiner || undefined,
        description: formData.description || undefined,
        stage: formData.stage as Workspace["stage"],
        tags: formData.tags
          ? formData.tags
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
      };

      await firebaseDatabase.updateWorkspace(workspace.code, updates);
      toast.success("Project updated successfully");
      onSave?.();
      onClose();
    } catch (error) {
      console.error("Failed to update project:", error);
      toast.error("Failed to update project");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) {return null;}

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <Card
          className="w-full max-w-2xl max-h-[90vh] overflow-y-auto pointer-events-auto animate-in zoom-in-95 duration-200 border-2"
          style={{ borderColor: `${BUFFALO_BRAND.blue.primary}30` }}
        >
          <CardContent className="p-6">
            {/* Header */}
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-foreground">
                  Quick Edit Project
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Update your project details quickly
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="shrink-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Form */}
            <div className="space-y-5">
              {/* Project Name */}
              <div className="space-y-2">
                <Label htmlFor="projectName" className="text-sm font-medium">
                  Project Name *
                </Label>
                <Input
                  id="projectName"
                  value={formData.projectName}
                  onChange={(e) =>
                    setFormData({ ...formData, projectName: e.target.value })
                  }
                  placeholder="My Awesome Project"
                  required
                />
              </div>

              {/* One-liner */}
              <div className="space-y-2">
                <Label htmlFor="oneLiner" className="text-sm font-medium">
                  One-liner
                </Label>
                <Input
                  id="oneLiner"
                  value={formData.oneLiner}
                  onChange={(e) =>
                    setFormData({ ...formData, oneLiner: e.target.value })
                  }
                  placeholder="A brief, catchy description"
                  maxLength={100}
                />
                <p className="text-xs text-muted-foreground">
                  {formData.oneLiner.length}/100 characters
                </p>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-medium">
                  Description
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Detailed description of your project..."
                  rows={4}
                  className="resize-none"
                />
              </div>

              {/* Stage */}
              <div className="space-y-2">
                <Label htmlFor="stage" className="text-sm font-medium">
                  Stage
                </Label>
                <Select
                  value={formData.stage}
                  onValueChange={(value) =>
                    setFormData({ ...formData, stage: value as ProjectStage })
                  }
                >
                  <SelectTrigger id="stage">
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGES.map((stage) => (
                      <SelectItem key={stage.value} value={stage.value}>
                        {stage.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <Label htmlFor="tags" className="text-sm font-medium">
                  Tags
                </Label>
                <Input
                  id="tags"
                  value={formData.tags}
                  onChange={(e) =>
                    setFormData({ ...formData, tags: e.target.value })
                  }
                  placeholder="web, mobile, saas (comma-separated)"
                />
                <p className="text-xs text-muted-foreground">
                  Separate tags with commas
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  window.open(`/workspace/${workspace.code}`, "_blank")
                }
                leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                Open Full Editor
              </Button>
              <div className="flex gap-3">
                <Button variant="outline" onClick={onClose} disabled={saving}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saving || !formData.projectName.trim()}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
