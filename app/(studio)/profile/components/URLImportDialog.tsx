"use client";

import { m, AnimatePresence } from "framer-motion";
import {
  Loader2,
  Github,
  Globe,
  Link2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

import { ImportSuccessPreview } from "./ImportSuccessPreview";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge, Button, Input, Label, Progress } from "@/components/unified";
import { type GitHubConnection } from "@/services/githubOAuthService";
import {
  urlAnalyzerService,
  type UnifiedImportResult,
} from "@/services/urlAnalyzerService";

interface URLImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (result: UnifiedImportResult) => void;
  githubConnection?: GitHubConnection | null;
}

type ImportStatus =
  | "idle"
  | "analyzing"
  | "fetching"
  | "extracting"
  | "success"
  | "error";

export function URLImportDialog({
  isOpen,
  onClose,
  onImport,
  githubConnection = null,
}: URLImportDialogProps) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UnifiedImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const urlType = url ? urlAnalyzerService.detectURLType(url) : null;
  const isValidURL = url && urlAnalyzerService.isValidURL(url);

  const handleImport = async () => {
    if (!isValidURL) {
      setError(
        "Please enter a valid URL (must start with http:// or https://)",
      );
      return;
    }

    setError(null);
    setStatus("analyzing");
    setProgress(10);

    try {
      // Step 1: Analyzing URL type
      await new Promise((resolve) => setTimeout(resolve, 300));
      setProgress(25);

      // Step 2: Fetching data
      setStatus("fetching");
      setProgress(40);

      // Pass GitHub access token if connected
      const accessToken = githubConnection?.accessToken;
      const importResult = await urlAnalyzerService.importFromURL(
        url,
        accessToken,
      );

      // Step 3: Extracting BMC
      setStatus("extracting");
      setProgress(70);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Success!
      setProgress(100);
      setStatus("success");
      setResult(importResult);

      // Auto-close and import after brief delay
      setTimeout(() => {
        onImport(importResult);
        handleClose();
      }, 1500);
    } catch (err: unknown) {
      setStatus("error");
      const message =
        err instanceof Error ? err.message : "Failed to import from URL";
      setError(message);
      setProgress(0);
    }
  };

  const handleClose = () => {
    setUrl("");
    setStatus("idle");
    setProgress(0);
    setResult(null);
    setError(null);
    onClose();
  };

  const getStatusMessage = (): string => {
    switch (status) {
      case "analyzing":
        return "Analyzing URL...";
      case "fetching":
        return urlType === "github"
          ? "Fetching repository data..."
          : "Fetching website content...";
      case "extracting":
        return "Extracting project details with AI...";
      case "success":
        return "Project imported successfully!";
      case "error":
        return "Import failed";
      default:
        return "";
    }
  };

  const getURLTypeIcon = () => {
    if (!urlType) {
      return <Link2 className="h-4 w-4" />;
    }

    switch (urlType) {
      case "github":
        return <Github className="h-4 w-4" />;
      case "website":
        return <Globe className="h-4 w-4" />;
      default:
        return <Link2 className="h-4 w-4" />;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Import Project from URL</DialogTitle>
          <DialogDescription>
            Paste a GitHub repository or website URL to automatically import
            your project.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* URL Input */}
          <div className="space-y-2">
            <Label htmlFor="url">Project URL</Label>
            <div className="relative">
              <Input
                id="url"
                placeholder="https://github.com/username/repo or https://myproject.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={status !== "idle" && status !== "error"}
                className="pr-10"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {getURLTypeIcon()}
              </div>
            </div>

            {/* URL Type Badge */}
            {isValidURL && urlType && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {urlAnalyzerService.getURLTypeLabel(urlType)}
                  </Badge>
                  {urlType === "github" && (
                    <span className="text-xs text-muted-foreground">
                      Will fetch README, stars, and tech stack
                    </span>
                  )}
                  {urlType === "website" && (
                    <span className="text-xs text-muted-foreground">
                      Will scrape content and detect tech stack
                    </span>
                  )}
                </div>

                {/* GitHub Connection Tip */}
                {urlType === "github" && !githubConnection && (
                  <m.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-2 p-3 rounded-md bg-primary/5 border border-primary/20"
                  >
                    <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <p className="text-xs text-muted-foreground">
                      <strong className="text-foreground">Tip:</strong> Connect
                      GitHub for <strong>5,000 req/hr</strong> (vs 60), access
                      to private repos, and enhanced data.
                    </p>
                  </m.div>
                )}
              </div>
            )}
          </div>

          {/* Progress Indicator */}
          {status !== "idle" && status !== "error" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                {status === "success" ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <span className="text-green-600 font-medium">
                      {getStatusMessage()}
                    </span>
                  </>
                ) : (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-muted-foreground">
                      {getStatusMessage()}
                    </span>
                  </>
                )}
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}

          {/* Success Preview */}
          <AnimatePresence mode="wait">
            {status === "success" && result && (
              <m.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
              >
                <ImportSuccessPreview result={result} />
              </m.div>
            )}
          </AnimatePresence>

          {/* Error Display */}
          {status === "error" && error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Examples */}
          {status === "idle" && (
            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-2">Examples:</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>GitHub repo: https://github.com/vercel/next.js</li>
                <li>Live website: https://myapp.com</li>
                <li>Product demo: https://demo.myproject.io</li>
              </ul>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={status === "fetching" || status === "extracting"}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              void handleImport();
            }}
            disabled={
              !isValidURL ||
              status === "fetching" ||
              status === "extracting" ||
              status === "success"
            }
          >
            {status === "idle" || status === "error" ? (
              <>Import Project</>
            ) : status === "success" ? (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Imported!
              </>
            ) : (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing...
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
