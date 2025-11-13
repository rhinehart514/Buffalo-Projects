"use client";

import { m } from "framer-motion";
import { useRouter } from "next/navigation";
import type React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/unified";
import { ArrowRight, Github, Globe, FileText, Plus } from "@/icons";
import { BUFFALO_BRAND } from "@/tokens/brand";

interface ProjectCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenURLImport: () => void;
  onOpenBatchImport: () => void;
  onOpenFileImport?: () => void;
}

type ImportSource = "manual" | "github" | "url" | "pdf";

interface ImportOption {
  id: ImportSource;
  icon: typeof Github;
  label: string;
  description: string;
  action: () => void;
  badge?: string;
}

export function ProjectCreationModal({
  isOpen,
  onClose,
  onOpenURLImport,
  onOpenBatchImport,
  onOpenFileImport,
}: ProjectCreationModalProps) {
  const router = useRouter();

  const handleCreateProject = () => {
    onClose();
    router.push("/workspace/new");
  };

  const importOptions: ImportOption[] = [
    {
      id: "github",
      icon: Github,
      label: "GitHub Repository",
      description: "Import from your repo with README and stats",
      badge: "Auto-fill",
      action: () => {
        onClose();
        onOpenURLImport();
      },
    },
    {
      id: "url",
      icon: Globe,
      label: "Website or Live Product",
      description: "Showcase your live site or deployed app",
      action: () => {
        onClose();
        onOpenURLImport();
      },
    },
    {
      id: "pdf",
      icon: FileText,
      label: "Pitch Deck or Documentation",
      description: "Upload your presentation or project docs",
      action: () => {
        onClose();
        if (onOpenFileImport) {
          onOpenFileImport();
        }
      },
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">
            Add your project
          </DialogTitle>
          <DialogDescription>
            Start from scratch or import from an existing source
          </DialogDescription>
        </DialogHeader>

        <div className="py-6 space-y-6">
          {/* Primary CTA - Create New */}
          <m.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <button
              onClick={handleCreateProject}
              className="group relative w-full rounded-xl border-2 bg-card p-8 text-left transition-all duration-300 hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2"
              style={{
                borderColor: "hsl(var(--border))",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.borderColor = `${BUFFALO_BRAND.blue.primary}80`)
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.borderColor = "hsl(var(--border))")
              }
            >
              <div className="relative z-10 flex items-start justify-between gap-6">
                <div className="flex-1">
                  {/* Icon */}
                  <div
                    className="inline-flex h-12 w-12 items-center justify-center rounded-lg mb-4 transition-all duration-200 group-hover:scale-110"
                    style={{
                      backgroundColor: `${BUFFALO_BRAND.blue.primary}15`,
                      color: BUFFALO_BRAND.blue.primary,
                    }}
                  >
                    <Plus className="h-6 w-6" />
                  </div>

                  {/* Title */}
                  <h3 className="text-xl font-bold text-foreground mb-2">
                    Create New Project
                  </h3>

                  {/* Description */}
                  <p className="text-muted-foreground leading-relaxed mb-4">
                    Start with a blank slate. Add your project details, links,
                    and optionally use our{" "}
                    <span className="font-medium text-primary">
                      Beta Business Model Canvas
                    </span>{" "}
                    tools to develop your idea.
                  </p>

                  {/* Features */}
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary" className="text-xs">
                      Private by default
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      Publish when ready
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      Beta Canvas tools
                    </Badge>
                  </div>
                </div>

                {/* Arrow */}
                <ArrowRight
                  className="h-6 w-6 shrink-0 mt-12 transition-transform duration-300 group-hover:translate-x-1"
                  style={{ color: BUFFALO_BRAND.blue.primary }}
                />
              </div>

              {/* Hover gradient */}
              <div
                className="absolute inset-0 rounded-xl bg-gradient-to-br via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none"
                style={{
                  backgroundImage: `linear-gradient(to bottom right, ${BUFFALO_BRAND.blue.primary}0D, transparent, transparent)`,
                }}
              />
            </button>
          </m.div>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-card px-4 text-muted-foreground">
                Or import from
              </span>
            </div>
          </div>

          {/* Import Options */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="space-y-3"
          >
            {/* Import options grid */}
            <div className="grid grid-cols-1 gap-3">
              {importOptions.map((option, index) => {
                const Icon = option.icon;
                return (
                  <m.button
                    key={option.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={option.action}
                    className="group flex items-center gap-4 rounded-lg border-2 border-border bg-card p-5 text-left transition-all duration-200 hover:shadow-lg hover:scale-[1.01] active:scale-[0.99]"
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.borderColor = `${BUFFALO_BRAND.blue.primary}80`)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.borderColor = "hsl(var(--border))")
                    }
                  >
                    {/* Icon */}
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg transition-all duration-200 group-hover:scale-110"
                      style={{
                        backgroundColor: `${BUFFALO_BRAND.blue.primary}15`,
                        color: BUFFALO_BRAND.blue.primary,
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = `${BUFFALO_BRAND.blue.primary}30`)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = `${BUFFALO_BRAND.blue.primary}15`)
                      }
                    >
                      <Icon className="h-6 w-6" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-semibold text-foreground">
                          {option.label}
                        </h4>
                        {option.badge && (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border"
                            style={{
                              backgroundColor: `${BUFFALO_BRAND.blue.primary}15`,
                              color: BUFFALO_BRAND.blue.primary,
                              borderColor: `${BUFFALO_BRAND.blue.primary}30`,
                            }}
                          >
                            {option.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {option.description}
                      </p>
                    </div>

                    {/* Arrow */}
                    <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground opacity-0 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1" />
                  </m.button>
                );
              })}
            </div>

            {/* Bulk import option */}
            <div className="pt-4 border-t border-border">
              <button
                onClick={() => {
                  onClose();
                  onOpenBatchImport();
                }}
                className="group w-full flex items-center justify-between rounded-lg border-2 border-dashed border-border bg-muted/20 p-4 transition-all duration-200 hover:bg-muted/40"
                onMouseEnter={(e) =>
                  (e.currentTarget.style.borderColor = `${BUFFALO_BRAND.blue.primary}80`)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.borderColor = "hsl(var(--border))")
                }
              >
                <div className="text-left">
                  <h4 className="font-semibold text-foreground mb-1">
                    Import Multiple Projects
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Batch import from a list of URLs
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </m.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
