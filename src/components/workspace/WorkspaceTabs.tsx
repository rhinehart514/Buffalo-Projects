"use client";

import type { LucideIcon } from "lucide-react";
import {
  FileArchive,
  FileText,
  Layers3,
  Share2,
  StickyNote,
  LayoutDashboard,
} from "lucide-react";

import { Stack, Inline } from "@/components/layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui-next";
import { cn } from "@/lib/utils";

export type WorkspaceTabId =
  | "overview"
  | "canvas"
  | "journal"
  | "pivots"
  | "documents"
  | "share";

interface WorkspaceTabsProps {
  activeTab: WorkspaceTabId;
  onTabChange: (tab: WorkspaceTabId) => void;
}

const TAB_CONFIG: Array<{
  id: WorkspaceTabId;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: "overview",
    label: "Overview",
    description: "Project dashboard and next steps",
    icon: LayoutDashboard,
  },
  {
    id: "canvas",
    label: "Canvas",
    description: "Map value, audience, and delivery",
    icon: Layers3,
  },
  {
    id: "journal",
    label: "Journal",
    description: "Document learnings and interviews",
    icon: StickyNote,
  },
  {
    id: "pivots",
    label: "Pivots",
    description: "Track major shifts and decisions",
    icon: FileText,
  },
  {
    id: "documents",
    label: "Documents",
    description: "Store decks, research, and media",
    icon: FileArchive,
  },
  {
    id: "share",
    label: "Share",
    description: "Publish to mentors and peers",
    icon: Share2,
  },
];

export function WorkspaceTabs({ activeTab, onTabChange }: WorkspaceTabsProps) {
  return (
    <Stack gap="sm">
      {/* Mobile Select */}
      <div className="md:hidden">
        <Select
          value={activeTab}
          onValueChange={(value) => onTabChange(value as WorkspaceTabId)}
        >
          <SelectTrigger aria-label="Select workspace section">
            <SelectValue placeholder="Select section" />
          </SelectTrigger>
          <SelectContent>
            {TAB_CONFIG.map((tab) => (
              <SelectItem key={tab.id} value={tab.id}>
                {tab.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Desktop Tabs */}
      <nav className="hidden md:block" aria-label="Workspace tabs">
        <div className="grid gap-2 rounded-2xl border border-white/10 bg-white/5 p-2 md:grid-cols-6">
          {TAB_CONFIG.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <Button
                key={tab.id}
                type="button"
                variant="ghost"
                onClick={() => onTabChange(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-start justify-between gap-2 rounded-xl px-4 py-3 text-left transition-all",
                  "hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isActive
                    ? "border border-primary/40 bg-primary/15 text-foreground shadow-soft"
                    : "border border-transparent text-muted-foreground",
                )}
              >
                <Inline gap="xs" align="center">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="text-sm font-medium">{tab.label}</span>
                </Inline>
                <span className="text-xs text-muted-foreground">
                  {tab.description}
                </span>
              </Button>
            );
          })}
        </div>
      </nav>
    </Stack>
  );
}

export default WorkspaceTabs;
