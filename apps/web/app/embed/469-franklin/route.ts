const HTML = `<!doctype html>
<html lang="en" data-embed="true">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>469 Franklin exterior</title>
  <link rel="stylesheet" href="/places/469-franklin/model/embed.css">
</head>
<body>
  <button id="spin" type="button">Pause rotation</button>
  <main id="scene" aria-label="469 Franklin exterior 3D model"></main>
  <p id="loading" role="status">Loading 469 Franklin…</p>
  <script type="module" src="/places/469-franklin/model/embed.js"></script>
</body>
</html>`;

/** This public model may be framed only by Buffalo Projects itself. */
export function GET() {
  return new Response(HTML, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  });
}
