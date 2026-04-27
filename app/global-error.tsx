"use client";

import { AlertCircle } from "lucide-react";
import { useEffect } from "react";

import { logger } from "@/utils/logger";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global Error Boundary for App Router. Catches errors in the root layout
 * itself. Must include full HTML structure as it replaces the entire page.
 *
 * Spec: PAGES.md §3.9 — FocusShell, default microcopy variant.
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
          background: "#0A0D14",
          color: "#EAEDF3",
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
              background:
                "radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)",
              opacity: 0.35,
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", width: "100%", maxWidth: 440 }}>
            <div
              style={{
                borderRadius: 20,
                border: "1px solid rgba(255,255,255,0.063)",
                background: "rgba(255,255,255,0.024)",
                padding: 32,
                textAlign: "center",
                boxShadow:
                  "0 8px 40px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.03)",
                backdropFilter: "blur(56px)",
                WebkitBackdropFilter: "blur(56px)",
              }}
            >
              <AlertCircle
                aria-hidden
                size={24}
                strokeWidth={1.5}
                style={{ margin: "0 auto", color: "#E85D5D" }}
              />
              <h1
                style={{
                  marginTop: 16,
                  fontSize: 18,
                  fontWeight: 600,
                  color: "#EAEDF3",
                }}
              >
                Something broke.
              </h1>
              <p
                style={{
                  marginTop: 8,
                  fontSize: 13,
                  color: "#8B8FA5",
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
                    border: "1px solid rgba(255,255,255,0.063)",
                    background: "rgba(255,255,255,0.04)",
                    color: "#EAEDF3",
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
                    color: "#8B8FA5",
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
                color: "#5C6078",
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
