import type { ReactNode } from "react";

import ErrorBoundary from "@/components/ErrorBoundary";

/**
 * Auth Layout - Authentication routes (signin, signup, join)
 * Wraps auth features with error boundary to ensure users can still access auth flows
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      fallback={
        <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <h1 className="text-2xl font-bold text-white mb-4">
              Authentication Error
            </h1>
            <p className="text-white/50 mb-6">
              Something went wrong with authentication. Please try again.
            </p>
            <a
              href="/"
              className="inline-block px-6 py-3 bg-blue-500 text-white hover:brightness-110 rounded-lg transition-all"
            >
              Return Home
            </a>
          </div>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
