"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, HelpCircle, Sparkles } from "lucide-react";
import { useState, useMemo, useCallback, useEffect } from "react";
import type React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui-next";
import { CanvasField } from "@/components/workspace/CanvasField";
import { useViewport } from "@/hooks/useViewport";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { CanvasBlockId, Workspace } from "@/types";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BMC FIELD DEFINITIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface BMCFieldConfig {
  id: CanvasBlockId;
  title: string;
  hint: string;
  placeholder: string;
  helpText: string;
  examples: string[];
  gridArea: string;
  isCore?: boolean;
}

const BMC_FIELDS: BMCFieldConfig[] = [
  // ─── LEFT COLUMN ───────────────────────────────────────────────────
  {
    id: "keyPartners",
    title: "Key Partners",
    hint: "Who helps you deliver?",
    placeholder: "Strategic partners, key suppliers, critical collaborators...",
    helpText:
      "Who are your most important partners? Which key resources do they provide?",
    examples: [
      "City of Buffalo permit office, Chamber of Commerce",
      "Local HVAC contractors, senior centers, EMS partners",
    ],
    gridArea: "partners",
  },
  {
    id: "keyActivities",
    title: "Key Activities",
    hint: "What must you excel at?",
    placeholder: "Core activities to deliver value and operate...",
    helpText: "What key activities does your value proposition require?",
    examples: [
      "Software development, customer support, partnership management",
      "Hardware installation, 24/7 monitoring, emergency dispatch",
    ],
    gridArea: "activities",
  },
  {
    id: "keyResources",
    title: "Key Resources",
    hint: "What assets keep you moving?",
    placeholder: "People, technology, IP, capital, physical assets...",
    helpText: "What key resources does your value proposition require?",
    examples: [
      "Proprietary permit algorithm, government relationships, dev team",
      "IoT sensor tech, senior care network, emergency protocols",
    ],
    gridArea: "resources",
  },

  // ─── CENTER COLUMN (THE HERO) ──────────────────────────────────────
  {
    id: "valuePropositions",
    title: "Value Propositions",
    hint: "Why do customers care?",
    placeholder:
      "What problem are you solving? What makes your solution compelling?",
    helpText:
      "What value do you deliver to the customer? Which customer problems are you solving?",
    examples: [
      "Save small businesses 10+ hours/week on permit applications",
      "Prevent furnace failures for seniors with 24/7 smart monitoring",
    ],
    gridArea: "value",
    isCore: true,
  },

  // ─── RIGHT COLUMN ──────────────────────────────────────────────────
  {
    id: "customerRelationships",
    title: "Customer Relationships",
    hint: "How do you build trust?",
    placeholder: "How you acquire, retain, and grow relationships...",
    helpText: "What type of relationship does each customer segment expect?",
    examples: [
      "Self-service onboarding + live chat + quarterly check-ins",
      "White-glove install + 24/7 monitoring + monthly wellness calls",
    ],
    gridArea: "relationships",
  },
  {
    id: "channels",
    title: "Channels",
    hint: "How do you reach people?",
    placeholder: "Acquisition, sales, and delivery channels...",
    helpText:
      "Through which channels do your customer segments want to be reached?",
    examples: [
      "Direct sales to restaurants, referrals from accountants",
      "Partnership with senior centers, word-of-mouth, local ads",
    ],
    gridArea: "channels",
  },
  {
    id: "customerSegments",
    title: "Customer Segments",
    hint: "Who feels the pain most?",
    placeholder: "Describe your target customers...",
    helpText:
      "For whom are you creating value? Who are your most important customers?",
    examples: [
      "Buffalo restaurant owners, $500K-$2M annual revenue",
      "Senior homeowners (65+) living alone in Buffalo area",
    ],
    gridArea: "segments",
  },

  // ─── BOTTOM ROW (FULL WIDTH) ───────────────────────────────────────
  {
    id: "costStructure",
    title: "Cost Structure",
    hint: "Where does money go?",
    placeholder: "Fixed and variable costs to operate...",
    helpText:
      "What are the most important costs? Which key resources are most expensive?",
    examples: [
      "Fixed: $15K/mo salaries, $2K hosting. Variable: $5 per permit",
      "Fixed: $8K/mo ops. Variable: $150 hardware + $5/mo cellular",
    ],
    gridArea: "costs",
  },
  {
    id: "revenueStreams",
    title: "Revenue Streams",
    hint: "How do you earn?",
    placeholder: "Pricing, billing model, payment terms...",
    helpText:
      "For what value are customers willing to pay? What do they currently pay?",
    examples: [
      "$49/mo SaaS subscription + $5 per permit application",
      "$299 hardware + $29/mo monitoring subscription",
    ],
    gridArea: "revenue",
  },
];

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BMC BLOCK COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface BMCBlockProps {
  field: BMCFieldConfig;
  value: string;
  isComplete: boolean;
  onExpand: () => void;
}

function BMCBlock({ field, value, isComplete, onExpand }: BMCBlockProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onExpand();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onClick={onExpand}
      className={cn(
        "group relative flex h-full min-h-[200px] flex-col rounded-2xl border transition-all duration-200 cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        field.isCore
          ? "border-primary/40 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent"
          : "border-white/[0.08] bg-white/[0.02]",
        isComplete && !field.isCore && "border-primary/20 bg-primary/5",
        "hover:border-white/[0.12] hover:shadow-lg hover:shadow-primary/10",
      )}
      style={{ gridArea: field.gridArea }}
      aria-label={`${field.title}: ${value || "Not yet filled"}`}
    >
      {/* Header */}
      <div className="flex flex-col border-b border-white/[0.08] bg-white/[0.02] p-4 pointer-events-none">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              {isComplete ? (
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-primary" />
              ) : (
                <div className="h-4 w-4 flex-shrink-0 rounded-full border-2 border-muted-foreground/30" />
              )}
              <h3
                className={cn(
                  "text-sm font-bold uppercase tracking-wider",
                  field.isCore ? "text-primary" : "text-foreground",
                )}
              >
                {field.title}
              </h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{field.hint}</p>
          </div>

          <div className="h-8 w-8 flex items-center justify-center">
            <svg
              className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Content Preview */}
      <div className="flex-1 overflow-auto p-4 pointer-events-none">
        {value ? (
          <p className="text-sm leading-relaxed text-foreground/80 line-clamp-6">
            {value}
          </p>
        ) : (
          <p className="text-sm leading-relaxed italic text-muted-foreground/50">
            {field.placeholder}
          </p>
        )}
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPANDED BLOCK DIALOG
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface BlockDialogProps {
  field: BMCFieldConfig;
  value: string;
  projectName: string;
  description: string;
  bmcData: Workspace["bmcData"];
  isOpen: boolean;
  onClose: () => void;
  onChange: (value: string) => void;
  showExamples: boolean;
  onToggleExamples: () => void;
}

function BlockDialog({
  field,
  value,
  projectName,
  description,
  bmcData,
  isOpen,
  onClose,
  onChange,
  showExamples,
  onToggleExamples,
}: BlockDialogProps) {
  // Handle Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            {field.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {field.hint}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Help text */}
          <div className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <HelpCircle className="h-4 w-4 flex-shrink-0 text-muted-foreground mt-0.5" />
            <p className="text-sm text-muted-foreground">{field.helpText}</p>
          </div>

          {/* Examples toggle */}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleExamples}
              className="h-auto p-2 text-xs"
            >
              <Sparkles className="mr-1 h-3 w-3" />
              {showExamples ? "Hide" : "Show"} examples
            </Button>
          </div>

          {/* Examples */}
          <AnimatePresence>
            {showExamples && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3 overflow-hidden rounded-xl border border-primary/20 bg-primary/5 p-4"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Examples
                </p>
                <ul className="space-y-2">
                  {field.examples.map((example, idx) => (
                    <li
                      key={idx}
                      className="text-sm italic text-muted-foreground"
                    >
                      • {example}
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Editor */}
          <div>
            <CanvasField
              blockId={field.id}
              title={field.title}
              placeholder={field.placeholder}
              value={value}
              bmcData={bmcData}
              projectName={projectName}
              projectDescription={description}
              onChange={onChange}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN GRID COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function BusinessModelCanvasRefactored() {
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const breakpoint = useViewport();

  // Changed from Set to Record for better performance
  const [showExamples, setShowExamples] = useState<Record<string, boolean>>({});
  const [expandedField, setExpandedField] = useState<CanvasBlockId | null>(
    null,
  );

  const projectName = workspace?.projectName ?? "Untitled project";
  const description = workspace?.projectDescription ?? "";

  // ─── COMPLETION TRACKING ──────────────────────────────────────────
  const completion = useMemo(() => {
    if (!workspace) {
      return { completed: 0, total: BMC_FIELDS.length };
    }

    let completed = 0;
    BMC_FIELDS.forEach((field) => {
      const value = workspace.bmcData?.[field.id];
      if (value && value.trim().length > 0) {
        completed++;
      }
    });

    return { completed, total: BMC_FIELDS.length };
  }, [workspace]);

  // ─── HANDLERS ─────────────────────────────────────────────────────
  const handleChange = useCallback(
    (field: CanvasBlockId, value: string) => {
      if (!workspace) {
        return;
      }

      updateWorkspace({
        bmcData: {
          ...workspace.bmcData,
          [field]: value,
        },
        lastModified: new Date().toISOString(),
      });
    },
    [workspace, updateWorkspace],
  );

  const toggleExamples = useCallback((fieldId: CanvasBlockId) => {
    setShowExamples((prev) => ({ ...prev, [fieldId]: !prev[fieldId] }));
  }, []);

  // ─── LOADING STATE ────────────────────────────────────────────────
  if (!workspace) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-12 w-full rounded-2xl" />
        <Skeleton className="h-[600px] w-full rounded-2xl" />
      </div>
    );
  }

  const percentComplete = Math.round(
    (completion.completed / completion.total) * 100,
  );
  const expandedFieldConfig = expandedField
    ? BMC_FIELDS.find((f) => f.id === expandedField)
    : null;

  return (
    <div className="space-y-8">
      {/* ─── HEADER ─────────────────────────────────────────── */}
      <header className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex-1 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Business Model Canvas
          </p>
          <h2 className="font-display text-3xl font-bold text-foreground">
            The 9-Box Canvas
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Click any block to expand and edit. The spatial layout shows how
            your business model fits together.
          </p>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-6 py-4 backdrop-blur-sm">
          <div className="text-center">
            <div className="text-3xl font-bold text-foreground">
              {percentComplete}%
            </div>
            <div className="text-xs text-muted-foreground">Complete</div>
          </div>
          <div className="h-12 w-px bg-white/[0.08]" />
          <div className="text-center">
            <div className="text-3xl font-bold text-foreground">
              {completion.completed}/{completion.total}
            </div>
            <div className="text-xs text-muted-foreground">Blocks</div>
          </div>
        </div>
      </header>

      {/* ─── THE CANVAS GRID ────────────────────────────────── */}
      {breakpoint === "mobile" ? (
        // Mobile: Vertical stack
        <div className="space-y-4">
          {BMC_FIELDS.map((field) => {
            const value = workspace.bmcData?.[field.id] ?? "";
            const isComplete = value.trim().length > 0;

            return (
              <BMCBlock
                key={field.id}
                field={field}
                value={value}
                isComplete={isComplete}
                onExpand={() => setExpandedField(field.id)}
              />
            );
          })}
        </div>
      ) : breakpoint === "tablet" ? (
        // Tablet: 3-column grid
        <div className="grid grid-cols-3 gap-4">
          {BMC_FIELDS.map((field) => {
            const value = workspace.bmcData?.[field.id] ?? "";
            const isComplete = value.trim().length > 0;

            return (
              <BMCBlock
                key={field.id}
                field={field}
                value={value}
                isComplete={isComplete}
                onExpand={() => setExpandedField(field.id)}
              />
            );
          })}
        </div>
      ) : (
        // Desktop: 5-column BMC grid
        <div
          className="grid gap-4 min-h-[600px]"
          style={{
            gridTemplateAreas: `
              "partners activities value relationships segments"
              "partners resources value channels segments"
              "costs costs costs revenue revenue"
            `,
            gridTemplateColumns: "repeat(5, 1fr)",
            gridTemplateRows:
              "repeat(2, minmax(200px, 1fr)) minmax(200px, auto)",
          }}
        >
          {BMC_FIELDS.map((field) => {
            const value = workspace.bmcData?.[field.id] ?? "";
            const isComplete = value.trim().length > 0;

            return (
              <BMCBlock
                key={field.id}
                field={field}
                value={value}
                isComplete={isComplete}
                onExpand={() => setExpandedField(field.id)}
              />
            );
          })}
        </div>
      )}

      {/* ─── EXPANDED BLOCK DIALOG ─────────────────────────── */}
      {expandedFieldConfig && (
        <BlockDialog
          field={expandedFieldConfig}
          value={workspace.bmcData?.[expandedFieldConfig.id] ?? ""}
          projectName={projectName}
          description={description}
          bmcData={workspace.bmcData}
          isOpen={expandedField === expandedFieldConfig.id}
          onClose={() => setExpandedField(null)}
          onChange={(newValue) =>
            handleChange(expandedFieldConfig.id, newValue)
          }
          showExamples={showExamples[expandedFieldConfig.id] || false}
          onToggleExamples={() => toggleExamples(expandedFieldConfig.id)}
        />
      )}

      {/* ─── COMPLETION CTA ─────────────────────────────────── */}
      <AnimatePresence>
        {percentComplete === 100 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 to-accent/10 p-8 text-center"
          >
            <h3 className="mb-2 text-xl font-semibold text-foreground">
              Canvas complete! 🎉
            </h3>
            <p className="mb-6 text-sm text-muted-foreground">
              Your business model is fully mapped. Ready to publish and get
              feedback from Buffalo mentors?
            </p>
            <Button
              size="lg"
              className="rounded-full px-8"
              onClick={() => {
                // Navigate to share tab
                const event = new CustomEvent("workspace:navigate", {
                  detail: { tab: "share" },
                });
                window.dispatchEvent(event);
              }}
            >
              Publish project →
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default BusinessModelCanvasRefactored;
