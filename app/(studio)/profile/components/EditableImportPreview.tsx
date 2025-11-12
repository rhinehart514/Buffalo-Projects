"use client";

import { m } from "framer-motion";
import { useState } from "react";

import { ImportSuccessPreview } from "./ImportSuccessPreview";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge, Button, Input, Label, Textarea } from "@/components/unified";
import {
  CheckCircle2,
  Edit2,
  Save,
  X,
  AlertCircle,
  Eye,
  ExternalLink,
} from "@/icons";
import { cn } from "@/lib/utils";
import type { UnifiedImportResult } from "@/services/urlAnalyzerService";
import { BUFFALO_BRAND } from "@/tokens/brand";
import type { ProjectStage } from "@/types";

interface EditableImportPreviewProps {
  result: UnifiedImportResult;
  onUpdate: (updatedResult: UnifiedImportResult) => void;
  onConfirm: () => void;
  className?: string;
}

const STAGE_OPTIONS: { value: ProjectStage; label: string }[] = [
  { value: "idea", label: "Idea - Just getting started" },
  { value: "research", label: "Research - Validating assumptions" },
  { value: "planning", label: "Planning - Defining scope" },
  { value: "building", label: "Building - Active development" },
  { value: "testing", label: "Testing - Getting user feedback" },
  { value: "launching", label: "Launching - Going live" },
  { value: "scaling", label: "Scaling - Growing the business" },
];

export function EditableImportPreview({
  result,
  onUpdate,
  onConfirm,
  className,
}: EditableImportPreviewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedResult, setEditedResult] = useState(result);
  const [newTag, setNewTag] = useState("");

  const handleSave = () => {
    onUpdate(editedResult);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedResult(result); // Reset to original
    setIsEditing(false);
  };

  const handleAddTag = () => {
    if (newTag.trim() && !editedResult.tags?.includes(newTag.trim())) {
      setEditedResult({
        ...editedResult,
        tags: [...(editedResult.tags || []), newTag.trim()],
      });
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditedResult({
      ...editedResult,
      tags: editedResult.tags?.filter((tag) => tag !== tagToRemove),
    });
  };

  const openPreview = () => {
    if (result.sourceURL) {
      window.open(result.sourceURL, "_blank", "noopener,noreferrer");
    }
  };

  const hasWarnings = result.warnings && result.warnings.length > 0;
  const bmcFieldsCount = Object.values(result.bmcData || {}).filter(
    (v) => v && String(v).trim().length > 0,
  ).length;

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("space-y-4", className)}
    >
      {/* Header with AI badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: `${BUFFALO_BRAND.blue.primary}30` }}
          >
            <CheckCircle2
              className="h-4 w-4"
              style={{ color: BUFFALO_BRAND.blue.primary }}
            />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">
              Imported Project Data
            </h3>
            <p className="text-xs text-muted-foreground">
              Review this starting point - you&apos;ll complete more details
              after creating
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {result.sourceURL && (
            <Button variant="ghost" size="sm" onClick={openPreview}>
              <Eye className="h-4 w-4 mr-1" />
              Preview
            </Button>
          )}
          {!isEditing ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <Edit2 className="h-4 w-4 mr-1" />
              Edit
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={handleCancel}>
                <X className="h-4 w-4" />
              </Button>
              <Button variant="default" size="sm" onClick={handleSave}>
                <Save className="h-4 w-4 mr-1" />
                Save
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Editable Form or Read-Only Preview */}
      {isEditing ? (
        <div
          className="space-y-4 p-4 rounded-lg border"
          style={{
            borderColor: `${BUFFALO_BRAND.blue.primary}30`,
            backgroundColor: `${BUFFALO_BRAND.blue.primary}0D`,
          }}
        >
          {/* Project Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-project-name" className="text-xs font-medium">
              Project Name
            </Label>
            <Input
              id="edit-project-name"
              value={editedResult.projectName}
              onChange={(e) =>
                setEditedResult({
                  ...editedResult,
                  projectName: e.target.value,
                })
              }
              className="text-sm"
            />
          </div>

          {/* One-liner */}
          <div className="space-y-2">
            <Label htmlFor="edit-one-liner" className="text-xs font-medium">
              One-liner
            </Label>
            <Input
              id="edit-one-liner"
              value={editedResult.oneLiner || ""}
              onChange={(e) =>
                setEditedResult({
                  ...editedResult,
                  oneLiner: e.target.value,
                })
              }
              placeholder="A brief tagline for your project"
              className="text-sm"
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="edit-description" className="text-xs font-medium">
              Description
            </Label>
            <Textarea
              id="edit-description"
              value={editedResult.description}
              onChange={(e) =>
                setEditedResult({
                  ...editedResult,
                  description: e.target.value,
                })
              }
              rows={4}
              className="text-sm resize-none"
            />
          </div>

          {/* Stage */}
          <div className="space-y-2">
            <Label htmlFor="edit-stage" className="text-xs font-medium">
              Project Stage
            </Label>
            <Select
              value={editedResult.stage || "building"}
              onValueChange={(value) =>
                setEditedResult({
                  ...editedResult,
                  stage: value as ProjectStage,
                })
              }
            >
              <SelectTrigger id="edit-stage" className="text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAGE_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="text-sm"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label htmlFor="edit-tags" className="text-xs font-medium">
              Tags
            </Label>
            <div className="flex flex-wrap gap-2 mb-2">
              {editedResult.tags?.map((tag, index) => (
                <Badge
                  key={`${tag}-${index}`}
                  variant="secondary"
                  className="text-xs pr-1"
                >
                  {tag}
                  <button
                    onClick={() => handleRemoveTag(tag)}
                    className="ml-1 hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                id="edit-tags"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Add a tag"
                className="text-sm flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddTag}
                disabled={!newTag.trim()}
              >
                Add
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <ImportSuccessPreview result={editedResult} />
      )}

      {/* Extraction Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded-lg border bg-muted/30">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <CheckCircle2 className="h-3 w-3" />
            Confidence
          </div>
          <div className="text-lg font-semibold">
            {Math.round((editedResult.confidence || 0) * 100)}%
          </div>
        </div>
        <div className="p-3 rounded-lg border bg-muted/30">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <CheckCircle2 className="h-3 w-3" />
            BMC Fields
          </div>
          <div className="text-lg font-semibold">{bmcFieldsCount}/9</div>
        </div>
      </div>

      {/* Warnings */}
      {hasWarnings && (
        <div
          className="p-3 rounded-lg border"
          style={{
            borderColor: `${BUFFALO_BRAND.status.warning}30`,
            backgroundColor: `${BUFFALO_BRAND.status.warning}0D`,
          }}
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="h-4 w-4 shrink-0 mt-0.5"
              style={{ color: BUFFALO_BRAND.status.warning }}
            />
            <div className="space-y-1">
              <p className="text-xs font-medium text-foreground">
                Review These Points
              </p>
              <ul className="space-y-0.5">
                {result.warnings?.map((warning, index) => (
                  <li key={index} className="text-xs text-muted-foreground">
                    • {warning}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2 pt-2">
        <Button onClick={onConfirm} className="flex-1" size="lg">
          <CheckCircle2 className="mr-2 h-4 w-4" />
          {isEditing ? "Save & Create Project" : "Looks Good - Create Project"}
        </Button>
        {result.sourceURL && (
          <Button variant="outline" size="lg" onClick={openPreview}>
            <ExternalLink className="h-4 w-4" />
          </Button>
        )}
      </div>
    </m.div>
  );
}
