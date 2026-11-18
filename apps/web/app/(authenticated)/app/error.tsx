"use client";

import { useEffect } from "react";

import { LoadingScreen } from "@/profile/LoadingScreen";
import { Standby } from "@/profile/Standby";
import { logger } from "@/utils/logger";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // The message is for the log, never the page.
  useEffect(() => {
    logger.error("Route error boundary captured error", error);
  }, [error]);
  return (
    <LoadingScreen>
      <Standby status="error" what="your projects" exits onRetry={reset} />
    </LoadingScreen>
  );
}
