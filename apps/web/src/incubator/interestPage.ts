import { BUFFALO_BRAND, PUBLIC_EDITORIAL } from "@/tokens";

export function renderInterestPage(
  title: string,
  message: string,
  action = "",
) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · Buffalo Projects</title>
    <style>
      :root { color-scheme: light; }
      a { color: ${BUFFALO_BRAND.accent.dark}; text-underline-offset: .2em; }
      a:focus-visible, button:focus-visible { outline: 3px solid ${BUFFALO_BRAND.accent.primary}; outline-offset: 3px; }
      button { border: 1px solid ${BUFFALO_BRAND.accent.primary}; border-radius: 10px; background: ${BUFFALO_BRAND.accent.primary}; color: ${BUFFALO_BRAND.accent.foreground}; padding: 11px 16px; font: inherit; font-weight: 600; cursor: pointer; }
      button:hover { border-color: ${BUFFALO_BRAND.accent.hover}; background: ${BUFFALO_BRAND.accent.hover}; }
    </style>
  </head>
  <body style="margin:0;background:${PUBLIC_EDITORIAL.canvas};color:${PUBLIC_EDITORIAL.ink};font:16px/1.5 system-ui,-apple-system,sans-serif">
    <main style="box-sizing:border-box;max-width:640px;margin:0 auto;padding:64px 24px">
      <h1 style="margin:0 0 16px;font-size:28px">${title}</h1>
      <p style="margin:0 0 28px;color:${PUBLIC_EDITORIAL.muted}">${message}</p>
      ${action}
    </main>
  </body>
</html>`;
}
