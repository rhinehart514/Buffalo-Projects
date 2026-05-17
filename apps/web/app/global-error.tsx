"use client";

import { AlertCircle } from "lucide-react";
import { useEffect } from "react";

import { BACKGROUND, BORDER, BUTTON, CARD, ICON, TEXT } from "@/tokens";
import { logger } from "@/utils/logger";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global Error Boundary for App Router. Catches errors in the root layout
 * itself. Must include full HTML structure as it replaces the entire page.
 *
 * Spec: docs/product/PAGES.md §3.9 — FocusShell, default microcopy variant.
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/error#global-errorjs
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    logger.error("CRITICAL: Global error boundary triggered:", {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      userAgent:
        typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
    });
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          background: BACKGROUND.surface.base,
          color: TEXT.primary,
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <main
          role="alert"
          aria-live="assertive"
          style={{
            position: "relative",
            display: "flex",
            minHeight: "100vh",
            alignItems: "center",
            justifyContent: "center",
            padding: "48px 20px",
            overflow: "hidden",
          }}
        >
          <div
            aria-hidden
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 500,
              height: 500,
              transform: "translate(-50%, -50%)",
              borderRadius: "9999px",
              background: `radial-gradient(circle, ${BACKGROUND.info.glow} 0%, transparent 70%)`,
              opacity: 0.35,
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", width: "100%", maxWidth: 440 }}>
            <div
              style={{
                borderRadius: 20,
                border: `1px solid ${BORDER.glass.default}`,
                background: BACKGROUND.glass.fill,
                padding: 32,
                textAlign: "center",
                boxShadow: `${CARD.glass.shadow}, ${CARD.glass.innerHighlight}`,
                backdropFilter: "blur(56px)",
                WebkitBackdropFilter: "blur(56px)",
              }}
            >
              <AlertCircle
                aria-hidden
                size={24}
                strokeWidth={1.5}
                style={{ margin: "0 auto", color: ICON.error }}
              />
              <h1
                style={{
                  marginTop: 16,
                  fontSize: 18,
                  fontWeight: 600,
                  color: TEXT.primary,
                }}
              >
                Something broke.
              </h1>
              <p
                style={{
                  marginTop: 8,
                  fontSize: 13,
                  color: TEXT.secondary,
                  lineHeight: 1.5,
                }}
              >
                This wasn&apos;t supposed to happen. You can try again or report
                it if it keeps breaking.
              </p>

              <div
                style={{
                  marginTop: 24,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    logger.warn("User retrying after global error", {
                      errorMessage: error.message,
                      digest: error.digest,
                    });
                    reset();
                  }}
                  style={{
                    height: 40,
                    borderRadius: 12,
                    border: `1px solid ${BUTTON.secondary.border}`,
                    background: BUTTON.secondary.background.default,
                    color: BUTTON.secondary.text.default,
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Retry
                </button>
                <a
                  href="mailto:rhinehart514@gmail.com?subject=Error+Report"
                  style={{
                    height: 40,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: TEXT.secondary,
                    fontSize: 14,
                    fontWeight: 500,
                    textDecoration: "none",
                  }}
                >
                  Report this
                </a>
              </div>
            </div>
            <p
              style={{
                marginTop: 16,
                textAlign: "center",
                fontSize: 12,
                color: TEXT.tertiary,
              }}
            >
              Buffalo Projects
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
