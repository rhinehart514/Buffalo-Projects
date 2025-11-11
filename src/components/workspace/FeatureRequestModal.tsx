"use client";
/* eslint-disable @typescript-eslint/no-misused-promises, @typescript-eslint/no-floating-promises, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, no-alert, no-undef, no-console, no-case-declarations */

import { Lightbulb } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Textarea } from "@/components/ui-next";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Button,
} from "@/components/unified";
import { useAuthStore } from "@/stores/authStore";

interface FeatureRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceName?: string;
}

export function FeatureRequestModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
}: FeatureRequestModalProps) {
  const user = useAuthStore((state) => state.user);
  const [request, setRequest] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!request.trim()) {
      toast.error("Please describe what you need");
      return;
    }

    try {
      setIsSubmitting(true);

      const requestData = {
        userId: user?.uid || "anonymous",
        userEmail: user?.email || null,
        workspaceId,
        workspaceName: workspaceName || "Untitled Project",
        request: request.trim(),
        timestamp: new Date().toISOString(),
        status: "new",
      };

      const response = await fetch("/api/feature-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        throw new Error("Failed to submit request");
      }

      toast.success("Thanks! We'll review your request");
      setRequest("");
      onClose();
    } catch (error) {
      console.error("Feature request error:", error);
      toast.error("Failed to submit request");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-primary" />
            <DialogTitle>Request a Tool</DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            What tool or feature would help you validate this project faster?
          </p>

          <Textarea
            placeholder="Example: I need a way to track customer interview insights..."
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            rows={4}
            className="resize-none"
            disabled={isSubmitting}
          />

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={onClose}
              size="sm"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!request.trim() || isSubmitting}
              size="sm"
            >
              {isSubmitting ? "Sending..." : "Submit"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
