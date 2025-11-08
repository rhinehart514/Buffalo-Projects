"use client";

import { Sparkles, History, Link2, FileText, Info, X } from "lucide-react";
import { useState } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge, Button, LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from "@/components/unified";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

interface WorkspaceAssistPanelProps {
  workspace: Workspace;
  activeTab: WorkspaceTabId;
  className?: string;
}

/**
 * Assist Panel - Right sidebar showing context-aware help and tools
 *
 * Adapts content based on the active workspace tab:
 * - Canvas: Version history, evidence links, AI suggestions
 * - Journal: Writing tips, customer interview templates
 * - Pivots: Timeline visualization, pivot analysis
 * - Documents: Linked fields, organization tips
 * - Share: Publishing checklist, preview
 */
export function WorkspaceAssistPanel({
  workspace,
  activeTab,
  className,
}: WorkspaceAssistPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const renderCanvasAssist = () => {
    const recentVersions = workspace.versions?.slice(-5).reverse() || [];
    const evidenceCount = workspace.documents?.length || 0;

    return (
      <div className={cn("flex flex-col", SPACING.lg)}>
        {/* Version History */}
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3 flex items-center gap-2")}>
            <History className="h-4 w-4" />
            Version History
          </h3>
          {recentVersions.length > 0 ? (
            <div className="space-y-2">
              {recentVersions.map((version) => (
                <div
                  key={version.id}
                  className={cn(
                    "rounded-lg border border-white/10 bg-white/5 p-3 text-sm transition-colors hover:border-primary/30 hover:bg-white/10",
                    RADIUS.md
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className={cn(TYPOGRAPHY.body.sm)}>
                        {version.snapshot || "Auto-save"}
                      </p>
                      <p className={cn(TYPOGRAPHY.muted.sm, "mt-1")}>
                        {new Date(version.timestamp).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      v{workspace.versions?.indexOf(version)! + 1}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className={cn(TYPOGRAPHY.muted.sm, "italic")}>
              No versions yet. Create a snapshot to save your progress.
            </p>
          )}
        </div>

        {/* Evidence Links */}
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3 flex items-center gap-2")}>
            <Link2 className="h-4 w-4" />
            Evidence & Documents
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm)}>
            {evidenceCount > 0
              ? `${evidenceCount} ${evidenceCount === 1 ? "document" : "documents"} uploaded`
              : "No documents yet"}
          </p>
          <Button variant="ghost" size="sm" className="mt-2 gap-2">
            <FileText className="h-3 w-3" />
            View Documents
          </Button>
        </div>

        {/* AI Suggestions */}
        <div className="rounded-lg border border-primary/20 bg-primary/10 p-4">
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-2 flex items-center gap-2")}>
            <Sparkles className="h-4 w-4 text-primary" />
            AI Tip
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm)}>
            Consider adding specific metrics to your value proposition. Quantify the problem you're solving with data from customer interviews.
          </p>
        </div>
      </div>
    );
  };

  const renderJournalAssist = () => {
    return (
      <div className={cn("flex flex-col", SPACING.lg)}>
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3 flex items-center gap-2")}>
            <Sparkles className="h-4 w-4" />
            Writing Tips
          </h3>
          <ul className={cn("space-y-2", TYPOGRAPHY.muted.sm)}>
            <li>• Focus on customer quotes and specific behaviors</li>
            <li>• Document what surprised you during interviews</li>
            <li>• Note patterns across multiple conversations</li>
            <li>• Record metrics and data points, not just opinions</li>
          </ul>
        </div>

        <div className="rounded-lg border border-primary/20 bg-primary/10 p-4">
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-2")}>
            Interview Template
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm, "mb-3")}>
            Start with these proven customer interview questions:
          </p>
          <ul className={cn("space-y-1", TYPOGRAPHY.muted.sm)}>
            <li>• Tell me about the last time you faced [problem]</li>
            <li>• What solutions have you tried?</li>
            <li>• How much does this cost you in time/money?</li>
          </ul>
        </div>
      </div>
    );
  };

  const renderPivotsAssist = () => {
    const pivotCount = workspace.pivots?.length || 0;

    return (
      <div className={cn("flex flex-col", SPACING.lg)}>
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3")}>
            Pivot Analysis
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm)}>
            {pivotCount > 0
              ? `You've made ${pivotCount} ${pivotCount === 1 ? "pivot" : "pivots"} on this project.`
              : "No pivots detected yet. Pivots are automatically tracked when you make significant changes."}
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <h3 className={cn(TYPOGRAPHY.heading.xs, "mb-2")}>
            What counts as a pivot?
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm)}>
            Major changes to your value proposition, target customer, or business model. Small iterations don't count - pivots represent strategic shifts.
          </p>
        </div>
      </div>
    );
  };

  const renderDocumentsAssist = () => {
    return (
      <div className={cn("flex flex-col", SPACING.lg)}>
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3")}>
            Organization Tips
          </h3>
          <ul className={cn("space-y-2", TYPOGRAPHY.muted.sm)}>
            <li>• Link documents to specific BMC fields</li>
            <li>• Use descriptive file names</li>
            <li>• Tag documents by type (research, demo, pitch)</li>
            <li>• Keep your most important evidence at the top</li>
          </ul>
        </div>

        <div className="rounded-lg border border-primary/20 bg-primary/10 p-4">
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-2 flex items-center gap-2")}>
            <Info className="h-4 w-4" />
            Supported Files
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm)}>
            Upload PDFs, images, videos, and documents up to 10MB each. These can be linked to canvas fields as evidence.
          </p>
        </div>
      </div>
    );
  };

  const renderShareAssist = () => {
    const isPublic = workspace.isPublic;
    const hasSlug = !!workspace.slug;

    return (
      <div className={cn("flex flex-col", SPACING.lg)}>
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3")}>
            Publishing Checklist
          </h3>
          <ul className="space-y-2">
            <ChecklistItem
              label="Project name & description"
              complete={!!workspace.projectName && !!workspace.description}
            />
            <ChecklistItem
              label="Value proposition clear"
              complete={!!workspace.bmcData?.valuePropositions}
            />
            <ChecklistItem
              label="Target audience defined"
              complete={!!workspace.bmcData?.customerSegments}
            />
            <ChecklistItem
              label="At least 3 canvas fields"
              complete={
                Object.values(workspace.bmcData || {}).filter((v) => v).length >= 3
              }
            />
          </ul>
        </div>

        {isPublic && hasSlug && (
          <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-4">
            <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-2 text-green-400")}>
              Your project is live!
            </h3>
            <p className={cn(TYPOGRAPHY.muted.sm)}>
              Anyone can view your project at:
            </p>
            <code className="mt-2 block overflow-hidden text-ellipsis rounded bg-black/30 px-2 py-1 text-xs">
              {`/p/${workspace.slug}`}
            </code>
          </div>
        )}
      </div>
    );
  };

  const renderOverviewAssist = () => {
    return (
      <div className={cn("flex flex-col", SPACING.lg)}>
        <div>
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-3")}>
            Getting Started
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm, "mb-4")}>
            Your workspace has everything you need to develop and validate your business idea.
          </p>
          <ul className={cn("space-y-2", TYPOGRAPHY.muted.sm)}>
            <li>• <strong>Canvas:</strong> Map your business model</li>
            <li>• <strong>Journal:</strong> Document learnings</li>
            <li>• <strong>Documents:</strong> Upload evidence</li>
            <li>• <strong>Share:</strong> Get feedback</li>
          </ul>
        </div>

        <div className="rounded-lg border border-primary/20 bg-primary/10 p-4">
          <h3 className={cn(TYPOGRAPHY.heading.sm, "mb-2 flex items-center gap-2")}>
            <Sparkles className="h-4 w-4 text-primary" />
            Next Step
          </h3>
          <p className={cn(TYPOGRAPHY.muted.sm)}>
            Start by filling out your Business Model Canvas. Focus on value proposition and customer segments first.
          </p>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case "canvas":
        return renderCanvasAssist();
      case "journal":
        return renderJournalAssist();
      case "pivots":
        return renderPivotsAssist();
      case "documents":
        return renderDocumentsAssist();
      case "share":
        return renderShareAssist();
      default:
        return renderOverviewAssist();
    }
  };

  if (isCollapsed) {
    return null; // Could show a collapsed state, but for now just hide
  }

  return (
    <aside
      className={cn(
        "fixed right-0 top-16 z-30 flex h-[calc(100vh-4rem)] flex-col border-l border-white/10 bg-[#0a0a0a]",
        LAYOUT.panel.aside,
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 p-4">
        <h2 className={cn(TYPOGRAPHY.heading.sm)}>Assistant</h2>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setIsCollapsed(true)}
          aria-label="Close assistant panel"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1 p-4">
        {renderContent()}
      </ScrollArea>
    </aside>
  );
}

function ChecklistItem({
  label,
  complete,
}: {
  label: string;
  complete: boolean;
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <div
        className={cn(
          "flex h-5 w-5 items-center justify-center rounded-full border-2",
          complete
            ? "border-green-500 bg-green-500/20 text-green-500"
            : "border-muted-foreground/30 text-muted-foreground"
        )}
      >
        {complete && "✓"}
      </div>
      <span className={complete ? "text-foreground" : "text-muted-foreground"}>
        {label}
      </span>
    </li>
  );
}
