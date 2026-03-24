import type { ReactNode } from "react";

import ErrorBoundary from "@/components/ErrorBoundary";
import { AdaptiveNav } from "@/components/unified/AdaptiveNav";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark relative min-h-screen bg-background text-foreground selection:bg-primary/20">
      <AdaptiveNav />
      <ErrorBoundary
        fallback={
          <div className="flex items-center justify-center p-4 pt-32">
            <div className="text-center max-w-md">
              <h1 className="text-2xl font-bold text-foreground mb-4">
                Authentication Error
              </h1>
              <p className="text-muted-foreground mb-6">
                Something went wrong with authentication. Please try again.
              </p>
              <a
                href="/"
                className="inline-block px-6 py-3 bg-primary text-primary-foreground hover:bg-primary-hover rounded-lg transition-all"
              >
                Return Home
              </a>
            </div>
          </div>
        }
      >
        <main id="main-content" className="relative z-10">
          {children}
        </main>
      </ErrorBoundary>
    </div>
  );
}
