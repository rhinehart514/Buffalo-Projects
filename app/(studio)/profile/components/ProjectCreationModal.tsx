"use client";

import { m } from "framer-motion";
import { ArrowRight, Github, Globe, FileText, Plus, Lock } from "@/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/unified";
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
  const [showImportOptions, setShowImportOptions] = useState(false);

  const handleBusinessModelCreate = () => {
    onClose();
    router.push("/edit/new?type=workspace");
  };

  const handleQuickProfileCreate = () => {
    setShowImportOptions(true);
  };

  const handleManualCreate = () => {
    onClose();
    router.push("/edit/new?type=showcase");
  };

  const importOptions: ImportOption[] = [
    {
      id: "manual",
      icon: Plus,
      label: "Type it in yourself",
      description: "Manually enter your project details from scratch",
      badge: "Recommended",
      action: handleManualCreate,
    },
    {
      id: "github",
      icon: Github,
      label: "GitHub Repository",
      description: "Import from your repo with README and stats",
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
            What type of project do you want to create?
          </DialogTitle>
          <DialogDescription>
            Choose based on how you want to share and work on your project
          </DialogDescription>
        </DialogHeader>

        {!showImportOptions ? (
          // Main Two-Path Choice
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6">
            {/* Quick Profile Path */}
            <m.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <button
                onClick={handleQuickProfileCreate}
                className="group relative w-full h-full min-h-[320px] rounded-xl border-2 bg-card p-8 text-left transition-all duration-300 hover:shadow-xl hover:scale-[1.02] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2"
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
                <div className="relative z-10 flex flex-col h-full">
                  {/* Badge */}
                  <div
                    className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full text-xs font-medium mb-4"
                    style={{
                      backgroundColor: `${BUFFALO_BRAND.status.info}15`,
                      color: BUFFALO_BRAND.status.info,
                    }}
                  >
                    Get visible quickly
                  </div>

                  {/* Title */}
                  <h3 className="text-2xl font-bold text-foreground mb-3">
                    Quick Profile
                  </h3>

                  {/* Description */}
                  <p className="text-muted-foreground leading-relaxed mb-6">
                    Already built something? Create a quick profile to show it
                    off. Type in your details or import from GitHub, your
                    website, or a pitch deck.
                  </p>

                  {/* Privacy badge */}
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border mb-4">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      Private until you publish
                    </span>
                  </div>

                  {/* What you get */}
                  <div className="space-y-3 flex-1">
                    <p className="text-sm font-medium text-foreground mb-2">
                      What you get:
                    </p>
                    <div className="space-y-2">
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Quick setup - type or import</span>
                      </div>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Public profile page when published</span>
                      </div>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Perfect for showcasing finished work</span>
                      </div>
                    </div>
                  </div>

                  {/* CTA */}
                  <div
                    className="flex items-center gap-2 text-sm font-medium transition-transform duration-300 group-hover:translate-x-1 pt-6 mt-auto"
                    style={{ color: BUFFALO_BRAND.blue.primary }}
                  >
                    Create quick profile
                    <ArrowRight className="h-4 w-4" />
                  </div>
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

            {/* Business Model Path */}
            <m.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 30,
                delay: 0.1,
              }}
            >
              <button
                onClick={handleBusinessModelCreate}
                className="group relative w-full h-full min-h-[320px] rounded-xl border-2 bg-card p-8 text-left transition-all duration-300 hover:shadow-xl hover:scale-[1.02] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2"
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
                <div className="relative z-10 flex flex-col h-full">
                  {/* Badge */}
                  <div
                    className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full text-xs font-medium mb-4"
                    style={{
                      backgroundColor: `${BUFFALO_BRAND.blue.primary}15`,
                      color: BUFFALO_BRAND.blue.primary,
                    }}
                  >
                    Full business model tools
                  </div>

                  {/* Title */}
                  <h3 className="text-2xl font-bold text-foreground mb-3">
                    Business Model Project
                  </h3>

                  {/* Description */}
                  <p className="text-muted-foreground leading-relaxed mb-6">
                    Working on your business model? Use our guided canvas tools
                    to plan, iterate, and track your startup journey. Perfect
                    for customer discovery and pivots.
                  </p>

                  {/* Privacy badge */}
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border mb-4">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      Private by default · Publish when ready
                    </span>
                  </div>

                  {/* What you get */}
                  <div className="space-y-3 flex-1">
                    <p className="text-sm font-medium text-foreground mb-2">
                      What you get:
                    </p>
                    <div className="space-y-2">
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Business Model Canvas builder</span>
                      </div>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Evidence management and linking</span>
                      </div>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Version history and pivot tracking</span>
                      </div>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>Publish when ready to share</span>
                      </div>
                    </div>
                  </div>

                  {/* CTA */}
                  <div
                    className="flex items-center gap-2 text-sm font-medium transition-transform duration-300 group-hover:translate-x-1 pt-6 mt-auto"
                    style={{ color: BUFFALO_BRAND.blue.primary }}
                  >
                    Start with blank canvas
                    <ArrowRight className="h-4 w-4" />
                  </div>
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
          </div>
        ) : (
          // Import Source Selection
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="py-6 space-y-6"
          >
            {/* Back button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowImportOptions(false)}
              className="mb-2"
            >
              ← Back
            </Button>

            {/* Heading */}
            <div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                Where is your project?
              </h3>
              <p className="text-sm text-muted-foreground">
                Choose the source to import your project details from
              </p>

              {/* Privacy notice */}
              <div className="mt-4 flex items-start gap-3 rounded-lg bg-muted/50 border border-border p-4">
                <Lock
                  className="h-5 w-5 shrink-0 mt-0.5"
                  style={{ color: BUFFALO_BRAND.blue.primary }}
                />
                <div>
                  <p className="text-sm font-medium text-foreground mb-1">
                    Your data is protected
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Your project stays <strong>completely private</strong> until
                    you choose to publish it. You control who sees your work.
                  </p>
                </div>
              </div>
            </div>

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
        )}
      </DialogContent>
    </Dialog>
  );
}
