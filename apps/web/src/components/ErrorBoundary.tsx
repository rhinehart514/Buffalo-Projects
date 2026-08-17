"use client";

import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { logger } from "@/utils/logger";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to monitoring service instead of console
    logger.error("Error caught by boundary:", {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });
  }

  public override render() {
    if (this.state.hasError) {
      // Use custom fallback if provided, otherwise use default
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback - don't expose error details in production
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
          <Surface
            variant="raised"
            radius="lg"
            padding="lg"
            className="max-w-md text-center"
          >
            <h1 className="mb-4 text-3xl font-semibold tracking-tight text-foreground">
              Something went wrong
            </h1>
            <p className="mb-6 text-foreground-secondary">
              We&apos;re sorry, but something unexpected happened. Please try
              refreshing the page.
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => window.location.reload()}
            >
              Refresh Page
            </Button>
          </Surface>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
