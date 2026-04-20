"use client";

import { useCallback } from "react";

/**
 * Offline fallback page.
 * Served by the service worker when network is unavailable and no cache exists.
 */
export default function OfflinePage() {
  const handleRetry = useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="text-center max-w-md">
        {/* Offline icon */}
        <div className="w-16 h-16 mx-auto text-muted-foreground">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-full h-full"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
          </svg>
        </div>

        <h1 className="mt-6 text-xl font-semibold text-foreground">
          You&apos;re offline
        </h1>

        <p className="mt-2 text-muted-foreground">
          Check your internet connection and try again.
        </p>

        <p className="mt-4 text-sm text-muted-foreground">
          Any work you&apos;ve logged will sync automatically when you
          reconnect.
        </p>

        <button
          onClick={handleRetry}
          className="mt-6 px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
