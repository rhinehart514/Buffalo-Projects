import { NextResponse } from "next/server";

import { BUFFALO_BRAND, PUBLIC_EDITORIAL } from "@/tokens";

// The plain pages behind links in alert email: confirm, manage, unsubscribe.
// They render without the app so they work from any mail client, and every
// sentence says exactly what happened.

const responseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** `title` and `message` are plain text; `action` is trusted markup. */
export function alertPage(
  title: string,
  message: string,
  action: string,
): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>${escapeHtml(title)} · Buffalo Projects</title>
    <style>
      a { color: ${BUFFALO_BRAND.accent.dark}; text-underline-offset: .2em; }
      button { border: 1px solid ${BUFFALO_BRAND.accent.primary}; border-radius: 10px; background: ${BUFFALO_BRAND.accent.primary}; color: ${BUFFALO_BRAND.accent.foreground}; padding: 11px 16px; font: inherit; font-weight: 600; cursor: pointer; }
      button.quiet { border-color: ${PUBLIC_EDITORIAL.line}; background: transparent; color: ${PUBLIC_EDITORIAL.ink}; padding: 6px 12px; font-weight: 500; }
      ul { margin: 0 0 28px; padding: 0; list-style: none; }
      li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 0; border-bottom: 1px solid ${PUBLIC_EDITORIAL.line}; }
      fieldset { margin: 0 0 28px; padding: 0; border: 0; }
      label { margin-right: 16px; }
      a:focus-visible, button:focus-visible, input:focus-visible { outline: 3px solid ${BUFFALO_BRAND.accent.primary}; outline-offset: 3px; }
    </style>
  </head>
  <body style="margin:0;background:${PUBLIC_EDITORIAL.canvas};color:${PUBLIC_EDITORIAL.ink};font:16px/1.5 system-ui,-apple-system,sans-serif">
    <main style="box-sizing:border-box;max-width:640px;margin:0 auto;padding:64px 24px">
      <h1 style="margin:0 0 16px;font-size:28px">${escapeHtml(title)}</h1>
      <p style="margin:0 0 28px;color:${PUBLIC_EDITORIAL.muted}">${escapeHtml(message)}</p>
      ${action}
    </main>
  </body>
</html>`;
}

export function respondWithPage(html: string, status: number) {
  return new NextResponse(html, { status, headers: responseHeaders });
}
