"use client";
/* eslint-disable @typescript-eslint/no-misused-promises, @typescript-eslint/no-floating-promises, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, no-alert, no-undef, no-console, no-case-declarations */

import { m } from "framer-motion";
import {
  Plus,
  Zap,
  Github,
  Globe,
  FileText,
  Linkedin,
  ArrowRight,
  Sparkles,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/unified";
import { cn } from "@/lib/utils";

interface ProjectCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenURLImport: () => void;
  onOpenBatchImport: () => void;
  onOpenFileImport?: () => void;
}

type ImportSource = "github" | "url" | "pdf" | "linkedin";

interface ImportOption {
  id: ImportSource;
  icon: typeof Github;
  label: string;
  description: string;
  action: () => void;
  available: boolean;
}

export function ProjectCreationModal({
  isOpen,
  onClose,
  onOpenURLImport,
  onOpenBatchImport,
  onOpenFileImport,
}: ProjectCreationModalProps) {
  const router = useRouter();
  const [showQuickImportOptions, setShowQuickImportOptions] = useState(false);

  const handleCreateFromScratch = () => {
    onClose();
    router.push("/workspace/new");
  };

  const handleQuickImportClick = () => {
    setShowQuickImportOptions(true);
  };

  const importOptions: ImportOption[] = [
    {
      id: "github",
      icon: Github,
      label: "GitHub Repository",
      description: "Import from a GitHub repo with stats and README",
      action: () => {
        onClose();
        onOpenURLImport();
      },
      available: true,
    },
    {
      id: "url",
      icon: Globe,
      label: "Website or URL",
      description: "Import from any live website or product page",
      action: () => {
        onClose();
        onOpenURLImport();
      },
      available: true,
    },
    {
      id: "pdf",
      icon: FileText,
      label: "Pitch Deck / PDF",
      description: "Upload a PDF to extract your business model",
      action: () => {
        onClose();
        if (onOpenFileImport) {
          onOpenFileImport();
        }
      },
      available: !!onOpenFileImport,
    },
    {
      id: "linkedin",
      icon: Linkedin,
      label: "LinkedIn Profile",
      description: "Import your professional background and experience",
      action: () => {
        onClose();
        // TODO: Implement LinkedIn import
        console.log("LinkedIn import coming soon");
      },
      available: false, // Coming soon
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">
            How do you want to start?
          </DialogTitle>
          <DialogDescription>
            Choose to build your project from scratch or import from an existing
            source
          </DialogDescription>
        </DialogHeader>

        {!showQuickImportOptions ? (
          // Main Choice Screen
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6">
            {/* Create from Scratch */}
            <m.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <button
                onClick={handleCreateFromScratch}
                className="group relative w-full h-full min-h-[280px] rounded-xl border-2 border-border bg-gradient-to-br from-card to-muted/30 p-8 text-left transition-all duration-300 hover:border-primary/50 hover:shadow-xl hover:scale-[1.02] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                {/* Background decoration */}
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                {/* Glow effect */}
                <div className="absolute inset-0 rounded-xl bg-primary/20 blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-30 -z-10" />

                {/* Content */}
                <div className="relative z-10 flex flex-col items-center text-center space-y-4">
                  {/* Icon */}
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3">
                    <Plus className="h-8 w-8 text-primary transition-transform duration-300 group-hover:rotate-90" />
                  </div>

                  {/* Title */}
                  <h3 className="text-xl font-bold text-foreground">
                    Create from Scratch
                  </h3>

                  {/* Description */}
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Build your project step-by-step with our guided Business
                    Model Canvas. Perfect for new ideas or when you want full
                    control.
                  </p>

                  {/* Features */}
                  <div className="flex flex-col gap-2 w-full pt-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Sparkles className="h-3 w-3 text-primary" />
                      <span>Guided BMC builder</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Sparkles className="h-3 w-3 text-primary" />
                      <span>Stage tracking & pivots</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Sparkles className="h-3 w-3 text-primary" />
                      <span>Version history</span>
                    </div>
                  </div>

                  {/* CTA */}
                  <div className="flex items-center gap-2 text-sm font-medium text-primary transition-transform duration-300 group-hover:translate-x-1 pt-4">
                    Start building
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </button>
            </m.div>

            {/* Quick Import */}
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
                onClick={handleQuickImportClick}
                className="group relative w-full h-full min-h-[280px] rounded-xl border-2 border-border bg-gradient-to-br from-card to-muted/30 p-8 text-left transition-all duration-300 hover:border-primary/50 hover:shadow-xl hover:scale-[1.02] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                {/* Background decoration */}
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                {/* Glow effect */}
                <div className="absolute inset-0 rounded-xl bg-primary/20 blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-30 -z-10" />

                {/* Content */}
                <div className="relative z-10 flex flex-col items-center text-center space-y-4">
                  {/* Icon */}
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3">
                    <Zap className="h-8 w-8 text-primary transition-transform duration-300 group-hover:scale-110" />
                  </div>

                  {/* Title */}
                  <h3 className="text-xl font-bold text-foreground">
                    Quick Import
                  </h3>

                  {/* Description */}
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Import from GitHub, websites, PDFs, or LinkedIn. AI extracts
                    your business model automatically.
                  </p>

                  {/* Import sources preview */}
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted transition-transform duration-300 group-hover:scale-110">
                      <Github className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted transition-transform duration-300 group-hover:scale-110"
                      style={{ transitionDelay: "50ms" }}
                    >
                      <Globe className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted transition-transform duration-300 group-hover:scale-110"
                      style={{ transitionDelay: "100ms" }}
                    >
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/50 transition-transform duration-300 group-hover:scale-110"
                      style={{ transitionDelay: "150ms" }}
                    >
                      <Linkedin className="h-4 w-4 text-muted-foreground/50" />
                    </div>
                  </div>

                  {/* Features */}
                  <div className="flex flex-col gap-2 w-full pt-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Upload className="h-3 w-3 text-primary" />
                      <span>AI-powered extraction</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Upload className="h-3 w-3 text-primary" />
                      <span>Preview before creating</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Upload className="h-3 w-3 text-primary" />
                      <span>Batch import support</span>
                    </div>
                  </div>

                  {/* CTA */}
                  <div className="flex items-center gap-2 text-sm font-medium text-primary transition-transform duration-300 group-hover:translate-x-1 pt-4">
                    Choose import source
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </button>
            </m.div>
          </div>
        ) : (
          // Quick Import Options Screen
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="py-6 space-y-4"
          >
            {/* Back button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowQuickImportOptions(false)}
              className="mb-4"
            >
              ← Back to options
            </Button>

            {/* Import options grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {importOptions.map((option, index) => {
                const Icon = option.icon;
                return (
                  <m.button
                    key={option.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={option.action}
                    disabled={!option.available}
                    className={cn(
                      "group relative flex items-start gap-4 rounded-lg border-2 p-5 text-left transition-all duration-200",
                      option.available
                        ? "border-border bg-card hover:border-primary/50 hover:shadow-lg hover:scale-[1.02] active:scale-[0.99] cursor-pointer"
                        : "border-border/50 bg-muted/30 opacity-60 cursor-not-allowed",
                    )}
                  >
                    {/* Icon */}
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-all duration-200",
                        option.available
                          ? "bg-primary/10 text-primary group-hover:scale-110 group-hover:bg-primary/20"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <h4 className="font-semibold text-foreground flex items-center gap-2">
                        {option.label}
                        {!option.available && (
                          <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded">
                            Coming soon
                          </span>
                        )}
                      </h4>
                      <p className="text-sm text-muted-foreground leading-tight">
                        {option.description}
                      </p>
                    </div>

                    {/* Arrow indicator */}
                    {option.available && (
                      <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground opacity-0 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1" />
                    )}

                    {/* Hover gradient */}
                    {option.available && (
                      <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-primary/5 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 pointer-events-none" />
                    )}
                  </m.button>
                );
              })}
            </div>

            {/* Bulk import option */}
            <div className="pt-4 border-t">
              <button
                onClick={() => {
                  onClose();
                  onOpenBatchImport();
                }}
                className="group w-full flex items-center justify-between rounded-lg border-2 border-dashed border-border bg-muted/20 p-4 transition-all duration-200 hover:border-primary/50 hover:bg-muted/40"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <Upload className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-semibold text-foreground">
                      Bulk Import
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      Import multiple projects at once
                    </p>
                  </div>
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
