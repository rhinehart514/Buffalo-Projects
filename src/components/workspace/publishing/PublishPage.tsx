/**
 * Publish Page
 *
 * Two-column layout for the publish flow:
 * - Left: Scrollable form with collapsible sections
 * - Right: Sticky live preview and publish actions
 *
 * This replaces the monolithic QuickPublishPanel with a more
 * organized, responsive, and user-friendly design.
 */

"use client";

import { ImageCropModal } from "./ImageCropModal";
import { LivePreviewCard } from "./LivePreviewCard";
import { PublishActions } from "./PublishActions";
import { PublishFormProvider, usePublishForm } from "./PublishFormContext";
import {
  BasicsSection,
  VisualMediaSection,
  LinksSection,
  CommunitySection,
  TeamSection,
} from "./sections";

import { Button, ScrollArea } from "@/components/unified";
import { Download, Layers3 } from "@/icons";
import type { Workspace } from "@/types";

interface PublishPageInnerProps {
  onExpand: () => void;
  onImport?: () => void;
}

/**
 * Inner component that uses the form context
 */
function PublishPageInner({ onExpand, onImport }: PublishPageInnerProps) {
  const { state, closeCropModal, handleCropComplete } = usePublishForm();

  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-b from-black via-black/95 to-black">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-white/10 bg-black/40 px-6 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Get Your Shareable Link
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Create a professional page anyone can view
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onImport && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onImport}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-white/5"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Import</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={onExpand}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-white/5"
            >
              <Layers3 className="h-3.5 w-3.5" />
              <span>Workspace</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Two-Column Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Column: Scrollable Form */}
        <div className="flex-1 lg:max-w-2xl overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-6 space-y-4">
              <BasicsSection />
              <VisualMediaSection />
              <LinksSection />
              <CommunitySection />
              <TeamSection />

              {/* Mobile: Preview and Actions at bottom */}
              <div className="lg:hidden space-y-4 pt-4 border-t border-white/10">
                <LivePreviewCard />
                <PublishActions />
              </div>
            </div>
          </ScrollArea>
        </div>

        {/* Right Column: Sticky Preview (Desktop only) */}
        <div className="hidden lg:block w-96 border-l border-white/10 bg-black/20">
          <div className="sticky top-0 p-6 space-y-6 h-full overflow-auto">
            <LivePreviewCard />
            <PublishActions />
          </div>
        </div>
      </div>

      {/* Image Crop Modal */}
      <ImageCropModal
        isOpen={state.cropModal.isOpen}
        onClose={closeCropModal}
        imageFile={state.cropModal.imageFile}
        imageType={state.cropModal.imageType}
        onCropComplete={handleCropComplete}
      />
    </div>
  );
}

/**
 * Main export - wrapped with context provider
 */
export interface PublishPageProps {
  workspace: Workspace;
  onExpand: () => void;
  onImport?: () => void;
}

export function PublishPage({
  workspace,
  onExpand,
  onImport,
}: PublishPageProps) {
  return (
    <PublishFormProvider workspace={workspace}>
      <PublishPageInner onExpand={onExpand} onImport={onImport} />
    </PublishFormProvider>
  );
}
