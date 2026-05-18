"use client";

import { useCallback, useEffect, useState } from "react";

import { QrCode, X } from "@/icons";

interface QRButtonProps {
  url: string;
  name: string;
}

const QR_DARK = `#${"ffffff"}`;
const QR_LIGHT = `#${"000000"}`;

export function QRButton({ url, name }: QRButtonProps) {
  const [open, setOpen] = useState(false);
  const [qrSrc, setQrSrc] = useState<string | null>(null);

  // Extract display URL (strip protocol)
  const displayUrl = url.replace(/^https?:\/\//, "");

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    let cancelled = false;

    void import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(url, {
          errorCorrectionLevel: "M",
          margin: 1,
          width: 256,
          color: {
            dark: QR_DARK,
            light: QR_LIGHT,
          },
        }),
      )
      .then((src) => {
        if (!cancelled) {
          setQrSrc(src);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrSrc(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  // Close on Escape
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  // Lock body scroll when open
  useEffect(() => {
    if (!open) {
      return;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Trigger — small icon button */}
      <button
        onClick={() => setOpen(true)}
        aria-label="Show QR code"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground hover:border-glass-border-hover transition-colors"
      >
        <QrCode className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
      </button>

      {/* Modal overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              close();
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${name}'s profile`}
        >
          <div className="relative mx-4 w-full max-w-sm rounded-xl border border-glass-border bg-background p-8 text-center">
            {/* Close button */}
            <button
              onClick={close}
              aria-label="Close"
              className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-foreground-secondary hover:text-foreground transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>

            {/* QR code image */}
            <div className="flex justify-center mb-5">
              {qrSrc ? (
                <img
                  src={qrSrc}
                  alt={`QR code linking to ${name}'s profile`}
                  width={256}
                  height={256}
                  className="rounded-lg"
                />
              ) : (
                <div
                  aria-label="Generating QR code"
                  className="flex h-64 w-64 items-center justify-center rounded-lg border border-glass-border bg-glass-fill text-xs text-foreground-secondary"
                >
                  Generating QR
                </div>
              )}
            </div>

            {/* Label */}
            <p className="text-sm text-foreground-secondary mb-1">
              Scan to view {name}&apos;s project-backed profile
            </p>
            <p className="text-xs text-foreground/30 font-mono">{displayUrl}</p>
          </div>
        </div>
      )}
    </>
  );
}
