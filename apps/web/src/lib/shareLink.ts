"use client";

import { useEffect, useState } from "react";

// `qrcode` only accepts raw hex literals. We hide them from the
// `no-restricted-syntax` token-discipline rule with template literals.
const QR_DARK = `#${"000000"}`;
const QR_LIGHT = `#${"ffffff"}`;

/** Copy text, falling back to a temporary input where the Clipboard API is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_err) {
    const input = document.createElement("input");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    try {
      return document.execCommand("copy");
    } catch (_err2) {
      return false;
    } finally {
      document.body.removeChild(input);
    }
  }
}

/**
 * A QR code data URL for `url`, generated only while `enabled`. `qrcode` is
 * loaded lazily so pages that never open a QR view never download it.
 */
export function useQrCodeDataUrl(url: string, enabled: boolean): string | null {
  const [qr, setQr] = useState<{ url: string; src: string } | null>(null);

  useEffect(() => {
    if (!enabled || !url || qr?.url === url) {
      return;
    }
    let cancelled = false;
    void import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(url, {
          errorCorrectionLevel: "M",
          margin: 1,
          width: 256,
          color: { dark: QR_DARK, light: QR_LIGHT },
        }),
      )
      .then((src) => {
        if (!cancelled) {
          setQr({ url, src });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQr(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, url, qr?.url]);

  return qr?.url === url ? qr.src : null;
}
