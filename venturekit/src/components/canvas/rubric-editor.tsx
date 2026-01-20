"use client";

import { useState, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { cn } from "@/lib/utils";
import {
  Input,
  Textarea,
  Button,
  Card,
  CardContent,
  Badge,
} from "@/components/ui";
import {
  Plus,
  Trash2,
  GripVertical,
  Star,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { Rubric, RubricCriterion, RubricLevel } from "@/types";

interface RubricEditorProps {
  rubric: Partial<Rubric>;
  onChange: (rubric: Partial<Rubric>) => void;
  readOnly?: boolean;
  className?: string;
}

export function RubricEditor({
  rubric,
  onChange,
  readOnly = false,
  className,
}: RubricEditorProps) {
  const [expandedCriterion, setExpandedCriterion] = useState<string | null>(
    null,
  );

  const criteria = rubric.criteria || [];

  const addCriterion = () => {
    const newCriterion: RubricCriterion = {
      id: uuidv4(),
      rubricId: rubric.id || "",
      name: "New Criterion",
      description: "",
      weight: 1,
      maxPoints: 10,
      order: criteria.length,
      levels: [
        {
          id: uuidv4(),
          criterionId: "",
          name: "Excellent",
          description: "Exceeds expectations",
          points: 10,
          order: 0,
        },
        {
          id: uuidv4(),
          criterionId: "",
          name: "Good",
          description: "Meets expectations",
          points: 7,
          order: 1,
        },
        {
          id: uuidv4(),
          criterionId: "",
          name: "Satisfactory",
          description: "Approaching expectations",
          points: 5,
          order: 2,
        },
        {
          id: uuidv4(),
          criterionId: "",
          name: "Needs Work",
          description: "Below expectations",
          points: 2,
          order: 3,
        },
      ],
    };

    onChange({
      ...rubric,
      criteria: [...criteria, newCriterion],
    });
    setExpandedCriterion(newCriterion.id);
  };

  const updateCriterion = (id: string, updates: Partial<RubricCriterion>) => {
    onChange({
      ...rubric,
      criteria: criteria.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    });
  };

  const deleteCriterion = (id: string) => {
    onChange({
      ...rubric,
      criteria: criteria.filter((c) => c.id !== id),
    });
  };

  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const maxTotalPoints = rubric.maxScore || 100;

  return (
    <div className={cn("space-y-6", className)}>
      {/* Rubric Header */}
      <div className="space-y-4">
        <Input
          label="Rubric Name"
          value={rubric.name || ""}
          onChange={(e) => onChange({ ...rubric, name: e.target.value })}
          placeholder="e.g., Business Model Canvas Rubric"
          disabled={readOnly}
        />
        <Textarea
          label="Description"
          value={rubric.description || ""}
          onChange={(e) => onChange({ ...rubric, description: e.target.value })}
          placeholder="Describe what this rubric evaluates..."
          rows={2}
          disabled={readOnly}
        />
        <Input
          label="Maximum Score"
          type="number"
          value={rubric.maxScore || 100}
          onChange={(e) =>
            onChange({ ...rubric, maxScore: Number(e.target.value) })
          }
          min={1}
          disabled={readOnly}
        />
      </div>

      {/* Criteria List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            Grading Criteria
          </h3>
          {!readOnly && (
            <Button variant="outline" size="sm" onClick={addCriterion}>
              <Plus className="w-4 h-4 mr-1" />
              Add Criterion
            </Button>
          )}
        </div>

        {criteria.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
            <Star className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No criteria yet</p>
            {!readOnly && (
              <Button
                variant="link"
                size="sm"
                onClick={addCriterion}
                className="mt-2"
              >
                Add your first criterion
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {criteria.map((criterion, index) => (
              <CriterionCard
                key={criterion.id}
                criterion={criterion}
                index={index}
                isExpanded={expandedCriterion === criterion.id}
                onToggle={() =>
                  setExpandedCriterion(
                    expandedCriterion === criterion.id ? null : criterion.id,
                  )
                }
                onChange={(updates) => updateCriterion(criterion.id, updates)}
                onDelete={() => deleteCriterion(criterion.id)}
                totalWeight={totalWeight}
                maxTotalPoints={maxTotalPoints}
                readOnly={readOnly}
              />
            ))}
          </div>
        )}
      </div>

      {/* Summary */}
      {criteria.length > 0 && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Total Criteria:</span>
              <span className="font-medium">{criteria.length}</span>
            </div>
            <div className="flex items-center justify-between text-sm mt-2">
              <span className="text-gray-600">Total Weight:</span>
              <span className="font-medium">{totalWeight}</span>
            </div>
            <div className="flex items-center justify-between text-sm mt-2">
              <span className="text-gray-600">Max Points:</span>
              <span className="font-semibold text-gray-900">
                {maxTotalPoints}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface CriterionCardProps {
  criterion: RubricCriterion;
  index: number;
  isExpanded: boolean;
  onToggle: () => void;
  onChange: (updates: Partial<RubricCriterion>) => void;
  onDelete: () => void;
  totalWeight: number;
  maxTotalPoints: number;
  readOnly: boolean;
}

function CriterionCard({
  criterion,
  index,
  isExpanded,
  onToggle,
  onChange,
  onDelete,
  totalWeight,
  maxTotalPoints,
  readOnly,
}: CriterionCardProps) {
  const weightPercentage =
    totalWeight > 0 ? (criterion.weight / totalWeight) * 100 : 0;
  const pointsValue = (weightPercentage / 100) * maxTotalPoints;

  const addLevel = () => {
    const newLevel: RubricLevel = {
      id: uuidv4(),
      criterionId: criterion.id,
      name: "New Level",
      description: "",
      points: 0,
      order: criterion.levels.length,
    };
    onChange({ levels: [...criterion.levels, newLevel] });
  };

  const updateLevel = (levelId: string, updates: Partial<RubricLevel>) => {
    onChange({
      levels: criterion.levels.map((l) =>
        l.id === levelId ? { ...l, ...updates } : l,
      ),
    });
  };

  const deleteLevel = (levelId: string) => {
    onChange({
      levels: criterion.levels.filter((l) => l.id !== levelId),
    });
  };

  return (
    <Card className={cn(isExpanded && "ring-2 ring-gray-900")}>
      <div
        className="flex items-center gap-3 p-4 cursor-pointer"
        onClick={onToggle}
      >
        {!readOnly && (
          <button className="cursor-grab p-1 hover:bg-gray-100 rounded">
            <GripVertical className="w-4 h-4 text-gray-400" />
          </button>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-900">
              {criterion.name}
            </span>
            <Badge variant="secondary">
              {weightPercentage.toFixed(0)}% ({pointsValue.toFixed(0)} pts)
            </Badge>
          </div>
          {criterion.description && (
            <p className="text-xs text-gray-500 truncate mt-0.5">
              {criterion.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!readOnly && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
            >
              <Trash2 className="w-4 h-4 text-red-500" />
            </Button>
          )}
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t pt-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Criterion Name"
              value={criterion.name}
              onChange={(e) => onChange({ name: e.target.value })}
              disabled={readOnly}
            />
            <Input
              label="Weight"
              type="number"
              value={criterion.weight}
              onChange={(e) => onChange({ weight: Number(e.target.value) })}
              min={0.1}
              step={0.1}
              disabled={readOnly}
            />
          </div>

          <Textarea
            label="Description"
            value={criterion.description || ""}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Describe what this criterion evaluates..."
            rows={2}
            disabled={readOnly}
          />

          {/* Performance Levels */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700">
                Performance Levels
              </label>
              {!readOnly && (
                <Button variant="ghost" size="sm" onClick={addLevel}>
                  <Plus className="w-3 h-3 mr-1" />
                  Add Level
                </Button>
              )}
            </div>

            <div className="space-y-2">
              {criterion.levels
                .sort((a, b) => b.points - a.points)
                .map((level) => (
                  <div
                    key={level.id}
                    className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex-1 grid grid-cols-3 gap-3">
                      <Input
                        value={level.name}
                        onChange={(e) =>
                          updateLevel(level.id, { name: e.target.value })
                        }
                        placeholder="Level name"
                        disabled={readOnly}
                      />
                      <Input
                        value={level.description || ""}
                        onChange={(e) =>
                          updateLevel(level.id, { description: e.target.value })
                        }
                        placeholder="Description"
                        disabled={readOnly}
                      />
                      <Input
                        type="number"
                        value={level.points}
                        onChange={(e) =>
                          updateLevel(level.id, {
                            points: Number(e.target.value),
                          })
                        }
                        placeholder="Points"
                        min={0}
                        disabled={readOnly}
                      />
                    </div>
                    {!readOnly && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => deleteLevel(level.id)}
                      >
                        <Trash2 className="w-3 h-3 text-gray-400" />
                      </Button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

// Grading view for professors to grade student submissions
interface RubricGraderProps {
  rubric: Rubric;
  grades: Record<string, number>;
  feedback: Record<string, string>;
  onChange: (
    grades: Record<string, number>,
    feedback: Record<string, string>,
  ) => void;
  className?: string;
}

export function RubricGrader({
  rubric,
  grades,
  feedback,
  onChange,
  className,
}: RubricGraderProps) {
  const handleGradeChange = (criterionId: string, points: number) => {
    onChange({ ...grades, [criterionId]: points }, feedback);
  };

  const handleFeedbackChange = (criterionId: string, text: string) => {
    onChange(grades, { ...feedback, [criterionId]: text });
  };

  const totalWeight = rubric.criteria.reduce((sum, c) => sum + c.weight, 0);
  const totalScore = Object.entries(grades).reduce(
    (sum, [criterionId, points]) => {
      const criterion = rubric.criteria.find((c) => c.id === criterionId);
      if (!criterion) return sum;
      const weightPercentage = criterion.weight / totalWeight;
      return (
        sum +
        (points / criterion.maxPoints) * weightPercentage * rubric.maxScore
      );
    },
    0,
  );

  return (
    <div className={cn("space-y-6", className)}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{rubric.name}</h3>
          {rubric.description && (
            <p className="text-sm text-gray-500">{rubric.description}</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-gray-900">
            {totalScore.toFixed(1)}
          </p>
          <p className="text-sm text-gray-500">/ {rubric.maxScore} points</p>
        </div>
      </div>

      <div className="space-y-4">
        {rubric.criteria.map((criterion) => (
          <Card key={criterion.id}>
            <CardContent className="py-4 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-medium text-gray-900">
                    {criterion.name}
                  </h4>
                  {criterion.description && (
                    <p className="text-sm text-gray-500 mt-0.5">
                      {criterion.description}
                    </p>
                  )}
                </div>
                <Badge variant="outline">
                  {grades[criterion.id] || 0} / {criterion.maxPoints} pts
                </Badge>
              </div>

              {/* Level Selection */}
              <div className="grid grid-cols-4 gap-2">
                {criterion.levels
                  .sort((a, b) => b.points - a.points)
                  .map((level) => (
                    <button
                      key={level.id}
                      onClick={() =>
                        handleGradeChange(criterion.id, level.points)
                      }
                      className={cn(
                        "p-3 rounded-lg border text-left transition-all",
                        grades[criterion.id] === level.points
                          ? "border-gray-900 bg-gray-900 text-white"
                          : "border-gray-200 hover:border-gray-300",
                      )}
                    >
                      <p className="text-sm font-medium">{level.name}</p>
                      <p className="text-xs opacity-70 mt-0.5">
                        {level.points} pts
                      </p>
                    </button>
                  ))}
              </div>

              {/* Feedback */}
              <Textarea
                value={feedback[criterion.id] || ""}
                onChange={(e) =>
                  handleFeedbackChange(criterion.id, e.target.value)
                }
                placeholder="Add feedback for this criterion..."
                rows={2}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
