"use client";

import { useCallback, useEffect, useState } from "react";

interface QRButtonProps {
  url: string;
  name: string;
}

export function QRButton({ url, name }: QRButtonProps) {
  const [open, setOpen] = useState(false);

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(url)}&bgcolor=0a0a0a&color=ffffff&format=svg`;

  // Extract display URL (strip protocol)
  const displayUrl = url.replace(/^https?:\/\//, "");

  const close = useCallback(() => setOpen(false), []);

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
        {/* QR code icon — inline SVG */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect
            x="1"
            y="1"
            width="6"
            height="6"
            rx="0.5"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <rect x="3" y="3" width="2" height="2" fill="currentColor" />
          <rect
            x="9"
            y="1"
            width="6"
            height="6"
            rx="0.5"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <rect x="11" y="3" width="2" height="2" fill="currentColor" />
          <rect
            x="1"
            y="9"
            width="6"
            height="6"
            rx="0.5"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <rect x="3" y="11" width="2" height="2" fill="currentColor" />
          <rect x="9" y="9" width="2" height="2" fill="currentColor" />
          <rect x="13" y="9" width="2" height="2" fill="currentColor" />
          <rect x="9" y="13" width="2" height="2" fill="currentColor" />
          <rect x="13" y="13" width="2" height="2" fill="currentColor" />
          <rect x="11" y="11" width="2" height="2" fill="currentColor" />
        </svg>
      </button>

      {/* Modal overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              close();
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${name}'s project page`}
        >
          <div className="relative rounded-xl border border-glass-border bg-[#0a0a0a] p-8 text-center max-w-sm w-full mx-4">
            {/* Close button */}
            <button
              onClick={close}
              aria-label="Close"
              className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-foreground-secondary hover:text-foreground transition-colors"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M1 1L13 13M13 1L1 13"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            {/* QR code image */}
            <div className="flex justify-center mb-5">
              <img
                src={qrSrc}
                alt={`QR code linking to ${name}'s project page`}
                width={256}
                height={256}
                className="rounded-lg"
              />
            </div>

            {/* Label */}
            <p className="text-sm text-foreground-secondary mb-1">
              Scan to view {name}&apos;s project page
            </p>
            <p className="text-xs text-foreground/30 font-mono">{displayUrl}</p>
          </div>
        </div>
      )}
    </>
  );
}
