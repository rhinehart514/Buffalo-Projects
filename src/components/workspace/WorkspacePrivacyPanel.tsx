/**
 * Workspace Privacy Panel
 *
 * Central privacy controls: export, delete, encryption status.
 * No decorative elements - purely functional privacy management.
 */

"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button, Card } from "@/components/unified";
import { Download, Trash2, ShieldCheck } from "@/icons";
import {
  downloadWorkspaceExport,
  getExportSummary,
} from "@/utils/workspaceExport";
import type { Workspace } from "@/types";

import { WorkspaceDeleteDialog } from "./WorkspaceDeleteDialog";

interface WorkspacePrivacyPanelProps {
  workspace: Workspace;
}

export function WorkspacePrivacyPanel({
  workspace,
}: WorkspacePrivacyPanelProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportSummary = getExportSummary(workspace);

  const handleExport = () => {
    setExporting(true);
    try {
      downloadWorkspaceExport(workspace);
      toast.success("Workspace data exported", {
        description: `Downloaded ${exportSummary.totalSize} JSON file`,
      });
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Failed to export workspace data");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">
          Privacy & Data Control
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Export, delete, and manage your data autonomy
        </p>
      </div>

      {/* Export Data */}
      <Card className="border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Download className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold text-foreground">
                Export Your Data
              </h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Download all your project data in open JSON format. No limits, no
              paywalls.
            </p>
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>• {exportSummary.canvasFields} canvas fields</p>
              <p>• {exportSummary.documents} documents</p>
              <p>• {exportSummary.versions} version snapshots</p>
              <p>• Estimated size: {exportSummary.totalSize}</p>
            </div>
          </div>
          <Button
            onClick={handleExport}
            disabled={exporting}
            variant="outline"
            size="lg"
          >
            {exporting ? "Exporting..." : "Download Data"}
          </Button>
        </div>
      </Card>

      {/* Encryption Status */}
      <Card className="border-emerald-500/20 bg-emerald-500/5 p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-400 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-emerald-100 mb-1">
              Encryption Active
            </h3>
            <p className="text-xs text-emerald-200/80 leading-relaxed">
              Your data is encrypted in transit (HTTPS) and at rest (Firebase
              AES-256). Only your account can decrypt and read this data.
            </p>
          </div>
        </div>
      </Card>

      {/* Delete Project */}
      <Card className="border-destructive/30 bg-destructive/5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              <h3 className="text-lg font-semibold text-destructive-foreground">
                Delete Project
              </h3>
            </div>
            <p className="text-sm text-destructive-foreground/80 mb-3">
              Permanently delete this project and all associated data.
            </p>
            <ul className="space-y-1 text-xs text-destructive-foreground/70">
              <li>• Removed from servers within 24 hours</li>
              <li>• Purged from backups within 30 days</li>
              <li>• Unpublished from gallery immediately</li>
              <li>• Cannot be undone</li>
            </ul>
          </div>
          <Button
            onClick={() => setShowDeleteDialog(true)}
            variant="destructive"
            size="lg"
          >
            Delete Forever
          </Button>
        </div>
      </Card>

      {/* Privacy Charter Link */}
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs text-muted-foreground">
          <strong className="text-foreground">Your privacy rights:</strong> View
          our complete{" "}
          <a
            href="https://github.com/yourusername/buffalo-projects/blob/main/PRIVACY_CHARTER.md"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            Privacy Charter
          </a>{" "}
          for detailed commitments on data ownership, access control, and
          transparency.
        </p>
      </div>

      {/* Delete Dialog */}
      <WorkspaceDeleteDialog
        workspace={workspace}
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
      />
    </div>
  );
}
