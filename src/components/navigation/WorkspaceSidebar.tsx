import type { LucideIcon } from "lucide-react";
import { ClipboardList, FileText, History } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type WorkspaceSection = "canvas" | "journal" | "timeline";

interface WorkspaceSidebarProps {
  activeSection: WorkspaceSection;
  onSectionChange: (section: WorkspaceSection) => void;
  workspaceName?: string;
  workspaceCode: string;
}

const sections: Array<{
  id: WorkspaceSection;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: "canvas",
    label: "Business Model Canvas",
    description: "Define value, customers, and channels",
    icon: ClipboardList,
  },
  {
    id: "journal",
    label: "Project Journal",
    description: "Log insights, validation, and decisions",
    icon: FileText,
  },
  {
    id: "timeline",
    label: "Pivot Timeline",
    description: "Track key pivots and milestones",
    icon: History,
  },
];

export function WorkspaceSidebar({
  activeSection,
  onSectionChange,
  workspaceName,
  workspaceCode,
}: WorkspaceSidebarProps) {
  return (
    <aside className="space-y-6 lg:sticky lg:top-28">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
          Workspace
        </p>
        <p className="mt-2 text-sm font-semibold text-foreground">
          {workspaceName || "Untitled project"}
        </p>
        <p className="text-xs text-muted-foreground">Code: {workspaceCode}</p>
      </div>

      <div className="lg:hidden">
        <Select
          value={activeSection}
          onValueChange={(value) => onSectionChange(value as WorkspaceSection)}
        >
          <SelectTrigger aria-label="Select workspace section">
            <SelectValue placeholder="Select section" />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => (
              <SelectItem key={section.id} value={section.id}>
                {section.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <nav className="hidden lg:block" aria-label="Workspace sections">
        <ul className="space-y-2">
          {sections.map((section) => {
            const Icon = section.icon;
            const isActive = section.id === activeSection;

            return (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => onSectionChange(section.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "w-full rounded-2xl border border-white/10 px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    isActive
                      ? "bg-primary/15 text-foreground shadow-soft border-primary/40"
                      : "bg-white/5 text-muted-foreground hover:bg-white/8 hover:text-foreground",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "rounded-xl p-2",
                        isActive
                          ? "bg-primary/20 text-primary-foreground"
                          : "bg-white/10 text-muted-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {section.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {section.description}
                      </p>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

export default WorkspaceSidebar;
