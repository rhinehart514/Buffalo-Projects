"use client";

import { AlertCircle } from "lucide-react";
import { useEffect } from "react";

import { BACKGROUND, BUTTON, CARD, ICON, TEXT } from "@/tokens";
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
          minHeight: "100vh",
          background: BACKGROUND.surface.base,
          color: TEXT.primary,
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <style>{`
          .global-error-button {
            height: 40px;
            border-radius: 12px;
            border: 1px solid ${BUTTON.secondary.border};
            background: ${BUTTON.secondary.background.default};
            color: ${BUTTON.secondary.text.default};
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
            background: ${BUTTON.secondary.background.hover};
            border-color: ${BACKGROUND.glass.borderHover};
          }
          .global-error-button:focus-visible,
          .global-error-link:focus-visible {
            outline: 2px solid ${BACKGROUND.glass.borderHover};
            outline-offset: 2px;
          }
          .global-error-link {
            height: 40px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            color: ${TEXT.secondary};
            font-size: 14px;
            font-weight: 500;
            text-decoration: none;
            border-radius: 12px;
            transition:
              color 150ms ease,
              background-color 150ms ease;
          }
          .global-error-link:hover {
            color: ${TEXT.primary};
            background: ${BUTTON.ghost.background.hover};
          }
        `}</style>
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
          }}
        >
          <div style={{ position: "relative", width: "100%", maxWidth: 440 }}>
            <div
              style={{
                borderRadius: CARD.default.radius,
                border: `1px solid ${CARD.default.border}`,
                background: CARD.default.background,
                padding: 32,
                textAlign: "center",
                boxShadow: CARD.default.shadow,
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
                  className="global-error-button"
                >
                  Retry
                </button>
                <a
                  href="mailto:rhinehart514@gmail.com?subject=Error+Report"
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
