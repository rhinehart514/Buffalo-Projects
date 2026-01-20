"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { CanvasEditor } from "@/components/canvas/canvas-editor";
import {
  TAMSAMSOMCalculator,
  UnitEconomicsCalculator,
} from "@/components/canvas/calculator-tool";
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
  Badge,
} from "@/components/ui";
import {
  Save,
  Send,
  Clock,
  CheckCircle,
  AlertCircle,
  FileText,
  Info,
} from "lucide-react";
import { debounce } from "@/lib/utils";
import type { Tool, ToolSchema, ToolField, SubmissionStatus } from "@/types";

interface ToolSubmission {
  id: string;
  data: Record<string, unknown>;
  status: SubmissionStatus;
  grades?: Array<{ totalScore: number; feedback?: string }>;
}

export default function StudentToolPage() {
  const params = useParams();
  const toolId = params.id as string;

  const [tool, setTool] = useState<Tool | null>(null);
  const [submission, setSubmission] = useState<ToolSubmission | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch tool and existing submission
  useEffect(() => {
    async function loadData() {
      try {
        const [toolRes, submissionRes] = await Promise.all([
          fetch(`/api/tools/${toolId}`),
          fetch(`/api/submissions?toolId=${toolId}`),
        ]);

        const toolData = await toolRes.json();
        const submissionData = await submissionRes.json();

        if (toolData.success) {
          setTool(toolData.data);
        } else {
          setError(toolData.error);
        }

        if (submissionData.success && submissionData.data.length > 0) {
          const sub = submissionData.data[0];
          setSubmission(sub);
          setFormData(
            typeof sub.data === "string" ? JSON.parse(sub.data) : sub.data,
          );
        }
      } catch (err) {
        setError("Failed to load tool");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [toolId]);

  // Auto-save debounced
  const saveSubmission = useCallback(
    debounce(async (data: Record<string, unknown>) => {
      setSaving(true);
      try {
        const response = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ toolId, data }),
        });

        const result = await response.json();
        if (result.success) {
          setLastSaved(new Date());
          setSubmission(result.data);
        }
      } catch (err) {
        console.error("Auto-save failed:", err);
      } finally {
        setSaving(false);
      }
    }, 2000),
    [toolId],
  );

  const handleDataChange = (data: Record<string, unknown>) => {
    setFormData(data);
    saveSubmission(data);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      // Save first
      await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolId, data: formData }),
      });

      // Then update status to submitted
      const response = await fetch(`/api/submissions/${submission?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "submitted" }),
      });

      const result = await response.json();
      if (result.success) {
        setSubmission({ ...submission!, status: "submitted" });
      }
    } catch (err) {
      console.error("Submit failed:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900" />
      </div>
    );
  }

  if (error || !tool) {
    return (
      <div className="p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-gray-900">
          {error || "Tool not found"}
        </h2>
      </div>
    );
  }

  const schema: ToolSchema =
    typeof tool.schema === "string" ? JSON.parse(tool.schema) : tool.schema;

  const isSubmitted =
    submission?.status === "submitted" || submission?.status === "graded";

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Badge variant="outline" className="mb-2">
            {tool.type}
          </Badge>
          <h1 className="text-2xl font-bold text-gray-900">{tool.name}</h1>
          {tool.description && (
            <p className="text-gray-500 mt-1">{tool.description}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Status indicator */}
          <div className="flex items-center gap-2 text-sm">
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-gray-600" />
                <span className="text-gray-500">Saving...</span>
              </>
            ) : lastSaved ? (
              <>
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span className="text-gray-500">
                  Saved {lastSaved.toLocaleTimeString()}
                </span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-gray-400" />
                <span className="text-gray-500">Not saved</span>
              </>
            )}
          </div>

          {!isSubmitted && (
            <Button onClick={handleSubmit} loading={saving}>
              <Send className="w-4 h-4 mr-2" />
              Submit
            </Button>
          )}
        </div>
      </div>

      {/* Status Banner */}
      {submission?.status === "submitted" && (
        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-600" />
          <div>
            <p className="font-medium text-amber-800">
              Submitted - Awaiting Review
            </p>
            <p className="text-sm text-amber-600">
              Your submission is being reviewed by the instructor
            </p>
          </div>
        </div>
      )}

      {submission?.status === "graded" && submission.grades?.[0] && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-6 h-6 text-green-500" />
                <div>
                  <p className="font-medium text-gray-900">Graded</p>
                  <p className="text-sm text-gray-500">
                    {submission.grades[0].feedback || "No feedback provided"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-gray-900">
                  {submission.grades[0].totalScore}
                </p>
                <p className="text-sm text-gray-500">points</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      {tool.instructions && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Info className="w-4 h-4" />
              Instructions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 whitespace-pre-wrap">
              {tool.instructions}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Tool Content */}
      <Card>
        <CardContent className="py-6">
          <ToolRenderer
            tool={tool}
            schema={schema}
            data={formData}
            onChange={handleDataChange}
            readOnly={isSubmitted}
          />
        </CardContent>
      </Card>
    </div>
  );
}

interface ToolRendererProps {
  tool: Tool;
  schema: ToolSchema;
  data: Record<string, unknown>;
  onChange: (data: Record<string, unknown>) => void;
  readOnly: boolean;
}

function ToolRenderer({
  tool,
  schema,
  data,
  onChange,
  readOnly,
}: ToolRendererProps) {
  // Canvas Tools
  if (tool.type === "canvas") {
    return (
      <CanvasEditor
        type="bmc"
        data={data as Record<string, string>}
        onChange={(canvasData) => onChange(canvasData)}
        readOnly={readOnly}
      />
    );
  }

  // Calculator Tools
  if (tool.type === "calculator") {
    // Check if it's a preset calculator
    const schemaStr =
      typeof tool.schema === "string"
        ? tool.schema
        : JSON.stringify(tool.schema);

    if (schemaStr.includes("tam") || schemaStr.includes("TAM")) {
      return (
        <TAMSAMSOMCalculator
          values={data as Record<string, number>}
          onChange={(values) => onChange(values)}
          readOnly={readOnly}
        />
      );
    }

    if (
      schemaStr.includes("ltv") ||
      schemaStr.includes("LTV") ||
      schemaStr.includes("unit")
    ) {
      return (
        <UnitEconomicsCalculator
          values={data as Record<string, number>}
          onChange={(values) => onChange(values)}
          readOnly={readOnly}
        />
      );
    }
  }

  // Form-based tools (template, survey, etc.)
  const fields = schema.fields || [];

  return (
    <div className="space-y-6">
      {fields.map((field: ToolField) => (
        <FieldRenderer
          key={field.id}
          field={field}
          value={data[field.name]}
          onChange={(value) => onChange({ ...data, [field.name]: value })}
          readOnly={readOnly}
        />
      ))}
    </div>
  );
}

interface FieldRendererProps {
  field: ToolField;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly: boolean;
}

function FieldRenderer({
  field,
  value,
  onChange,
  readOnly,
}: FieldRendererProps) {
  const config = field.config || {};

  switch (field.type) {
    case "text":
    case "url":
      return (
        <Input
          label={field.label}
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={config.placeholder}
          helpText={config.helpText}
          required={field.required}
          disabled={readOnly}
        />
      );

    case "textarea":
    case "rich-text":
      return (
        <Textarea
          label={field.label}
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={config.placeholder}
          helpText={config.helpText}
          rows={config.rows || 4}
          required={field.required}
          disabled={readOnly}
        />
      );

    case "number":
      return (
        <Input
          type="number"
          label={field.label}
          value={(value as number) ?? ""}
          onChange={(e) =>
            onChange(e.target.value ? Number(e.target.value) : undefined)
          }
          placeholder={config.placeholder}
          helpText={config.helpText}
          min={config.min}
          max={config.max}
          step={config.step}
          required={field.required}
          disabled={readOnly}
        />
      );

    case "select":
      return (
        <Select
          label={field.label}
          value={(value as string) || ""}
          onChange={(val) => onChange(val)}
          options={config.options || []}
          placeholder={config.placeholder}
          helpText={config.helpText}
          required={field.required}
          disabled={readOnly}
        />
      );

    case "slider":
      return (
        <Slider
          label={field.label}
          value={(value as number) ?? config.min ?? 0}
          onChange={(val) => onChange(val)}
          min={config.min || 0}
          max={config.max || 100}
          step={config.step || 1}
          helpText={config.helpText}
          disabled={readOnly}
        />
      );

    case "checkbox":
      return (
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id={field.id}
            checked={(value as boolean) || false}
            onChange={(e) => onChange(e.target.checked)}
            disabled={readOnly}
            className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
          />
          <label
            htmlFor={field.id}
            className="text-sm font-medium text-gray-700"
          >
            {field.label}
          </label>
        </div>
      );

    default:
      return (
        <Input
          label={field.label}
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={readOnly}
        />
      );
  }
}
