"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

/**
 * Minimal Navigation Component
 * Ultra-simple nav with just logo and Sign In button
 */
export function MinimalNav() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.header
      className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md"
      initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
      {...(!shouldReduceMotion
        ? {
            animate: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.2, ease: "easeOut" },
            },
          }
        : {})}
      layout
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <button
          type="button"
          className="group flex items-center gap-2.5 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-medium text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => {
            router.push("/");
          }}
          aria-label="Buffalo Projects home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background font-semibold text-sm transition-all duration-200">
            B
          </span>
        </button>

        {/* Sign In Button */}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            router.push("/signin");
          }}
        >
          Sign In
        </Button>
      </div>
    </motion.header>
  );
}
