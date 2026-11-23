"use client";

import { useEffect } from "react";

import { AlertCircle } from "@/icons";
import { BUFFALO_BRAND, ICON, PUBLIC_EDITORIAL } from "@/tokens";
import { logger } from "@/utils/logger";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global Error Boundary for App Router. Catches errors in the root layout
 * itself. Must include full HTML structure as it replaces the entire page.
 *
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
          minHeight: "100dvh",
          background: PUBLIC_EDITORIAL.canvas,
          color: PUBLIC_EDITORIAL.ink,
          fontFamily: "General Sans, system-ui, sans-serif",
        }}
      >
        <style>{`
          .global-error-button {
            height: 40px;
            border-radius: 10px;
            border: 1px solid ${BUFFALO_BRAND.accent.primary};
            background: ${BUFFALO_BRAND.accent.primary};
            color: ${BUFFALO_BRAND.accent.foreground};
            font-size: 14px;
            font-weight: 500;
            cursor: pointer;
            transition:
              background-color 150ms ease,
              border-color 150ms ease,
              color 150ms ease,
              box-shadow 150ms ease,
              opacity 150ms ease;
          }
          .global-error-button:hover {
            background: ${BUFFALO_BRAND.accent.hover};
            border-color: ${BUFFALO_BRAND.accent.hover};
          }
          .global-error-button:focus-visible,
          .global-error-link:focus-visible {
            outline: 2px solid ${BUFFALO_BRAND.accent.primary};
            outline-offset: 2px;
          }
          .global-error-link {
            height: 40px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            color: ${PUBLIC_EDITORIAL.muted};
            font-size: 14px;
            font-weight: 500;
            text-decoration: none;
            border-radius: 10px;
            transition:
              color 150ms ease,
              background-color 150ms ease;
          }
          .global-error-link:hover {
            color: ${PUBLIC_EDITORIAL.ink};
            background: ${BUFFALO_BRAND.accent.subtle};
          }
        `}</style>
        <main
          role="alert"
          aria-live="assertive"
          style={{
            position: "relative",
            display: "flex",
            minHeight: "100dvh",
            alignItems: "center",
            justifyContent: "center",
            padding: "48px 20px",
          }}
        >
          <div style={{ position: "relative", width: "100%", maxWidth: 440 }}>
            <div
              style={{
                borderRadius: 14,
                border: `1px solid ${PUBLIC_EDITORIAL.line}`,
                background: PUBLIC_EDITORIAL.canvas,
                padding: 32,
                textAlign: "center",
                boxShadow: "none",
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
                  color: PUBLIC_EDITORIAL.ink,
                }}
              >
                Something broke.
              </h1>
              <p
                style={{
                  marginTop: 8,
                  fontSize: 13,
                  color: PUBLIC_EDITORIAL.muted,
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
                  className="global-error-button"
                >
                  Retry
                </button>
                <a
                  href="mailto:hi@buffaloprojects.com?subject=Error+Report"
                  className="global-error-link"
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
                color: PUBLIC_EDITORIAL.muted,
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
