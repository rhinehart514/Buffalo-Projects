import type {
  EmbedConfigurationV1,
  EmbedSection,
  PublicEmbedProjectionV1,
} from "./contracts";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}

function link(
  label: string,
  href: string,
  action: EmbedConfigurationV1["canonicalAction"],
): string {
  const target =
    action === "new-tab" ? ' target="_blank" rel="noopener noreferrer"' : "";
  return `<a href="${escapeHtml(href)}"${target}>${escapeHtml(label)}</a>`;
}

function renderIdentity(
  projection: PublicEmbedProjectionV1,
  configuration: EmbedConfigurationV1,
): string {
  const identity = projection.sections.identity;
  if (!identity) {
    return "";
  }
  const description = identity.description
    ? `<p class="embed-description">${escapeHtml(identity.description)}</p>`
    : "";
  const links = identity.links.length
    ? `<ul class="embed-links">${identity.links
        .map(
          (item) =>
            `<li>${link(item.label, item.href, configuration.canonicalAction)}</li>`,
        )
        .join("")}</ul>`
    : "";
  return `<section aria-labelledby="embed-identity"><h2 id="embed-identity">About</h2>${description}${links}</section>`;
}

function renderActivity(
  projection: PublicEmbedProjectionV1,
  configuration: EmbedConfigurationV1,
): string {
  const activity = projection.sections.activity;
  if (!activity) {
    return "";
  }
  const items = [...activity.jobs, ...activity.events];
  if (items.length === 0) {
    return "";
  }
  return `<section aria-labelledby="embed-activity"><h2 id="embed-activity">Current activity</h2><ul class="embed-activity">${items
    .map((item) => {
      const detail = [item.dateLabel, item.sourceLabel]
        .filter((value): value is string => Boolean(value))
        .join(" · ");
      const summary = item.summary ? `<p>${escapeHtml(item.summary)}</p>` : "";
      return `<li><h3>${link(item.title, item.href, configuration.canonicalAction)}</h3>${detail ? `<small>${escapeHtml(detail)}</small>` : ""}${summary}</li>`;
    })
    .join("")}</ul></section>`;
}

function renderAvailability(projection: PublicEmbedProjectionV1): string {
  const availability = projection.sections.availability;
  if (!availability) {
    return "";
  }
  const next = availability.nextAvailableLabel
    ? `<p><strong>Next availability:</strong> ${escapeHtml(availability.nextAvailableLabel)}</p>`
    : "";
  const updated = availability.updatedAt
    ? `<small>Updated ${escapeHtml(availability.updatedAt)}</small>`
    : "";
  return `<section aria-labelledby="embed-availability"><h2 id="embed-availability">Availability</h2><p>${escapeHtml(availability.summary)}</p>${next}${updated}</section>`;
}

function renderParticipation(
  projection: PublicEmbedProjectionV1,
  configuration: EmbedConfigurationV1,
): string {
  const participation = projection.sections.participation;
  if (!participation) {
    return "";
  }
  const description = participation.description
    ? `<p>${escapeHtml(participation.description)}</p>`
    : "";
  return `<section aria-labelledby="embed-participation"><h2 id="embed-participation">Participate</h2>${description}<p class="embed-action">${link(participation.label, participation.href, configuration.canonicalAction)}</p></section>`;
}

function renderCohort(
  projection: PublicEmbedProjectionV1,
  configuration: EmbedConfigurationV1,
): string {
  const cohort = projection.sections.cohort;
  if (!cohort) {
    return "";
  }
  const invitation =
    cohort.invitationHref && cohort.invitationLabel
      ? `<p class="embed-action">${link(cohort.invitationLabel, cohort.invitationHref, configuration.canonicalAction)}</p>`
      : "";
  return `<section aria-labelledby="embed-cohort"><h2 id="embed-cohort">Continuing together</h2><p>${escapeHtml(cohort.summary)}</p>${invitation}</section>`;
}

const THEME_CLASS: Record<EmbedConfigurationV1["theme"], string> = {
  light: "embed-theme-light",
  dark: "embed-theme-dark",
  system: "embed-theme-system",
};

export function renderEmbedDocument(
  projection: PublicEmbedProjectionV1,
  configuration: EmbedConfigurationV1,
): string {
  const selected = new Set<EmbedSection>(configuration.sections);
  const sections = [
    selected.has("identity") ? renderIdentity(projection, configuration) : "",
    selected.has("activity") ? renderActivity(projection, configuration) : "",
    selected.has("availability") ? renderAvailability(projection) : "",
    selected.has("participation")
      ? renderParticipation(projection, configuration)
      : "",
    selected.has("cohort") ? renderCohort(projection, configuration) : "",
  ].join("");
  const attribution = projection.attribution.href
    ? link(
        projection.attribution.label,
        projection.attribution.href,
        configuration.canonicalAction,
      )
    : escapeHtml(projection.attribution.label);
  const freshness = projection.attribution.freshnessLabel
    ? `<span>${escapeHtml(projection.attribution.freshnessLabel)}</span>`
    : "";

  return `<!doctype html>
<html lang="${escapeHtml(configuration.locale)}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="${configuration.theme === "system" ? "light dark" : configuration.theme}">
    <title>${escapeHtml(projection.title)} · Buffalo Projects</title>
    <style>
      :root { color-scheme: light dark; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; background: Canvas; color: CanvasText; }
      main { max-width: 42rem; margin: 0 auto; padding: 1.25rem; }
      h1, h2, h3 { line-height: 1.15; }
      h1 { margin: 0; font-size: clamp(1.5rem, 5vw, 2rem); }
      h2 { margin: 0 0 .65rem; font-size: 1rem; }
      h3 { margin: 0; font-size: .95rem; }
      p { line-height: 1.55; }
      a { color: LinkText; }
      section { border-top: 1px solid color-mix(in srgb, CanvasText 24%, transparent); margin-top: 1.25rem; padding-top: 1.15rem; }
      .embed-description { margin: .85rem 0 0; }
      .embed-links, .embed-activity { display: grid; gap: .65rem; margin: .85rem 0 0; padding: 0; list-style: none; }
      .embed-activity li { border-left: .2rem solid Highlight; padding-left: .75rem; }
      .embed-activity p { margin: .35rem 0 0; }
      .embed-activity small, section > small, footer span { color: GrayText; }
      .embed-action { margin-bottom: 0; font-weight: 650; }
      footer { display: flex; flex-wrap: wrap; gap: .5rem 1rem; border-top: 1px solid color-mix(in srgb, CanvasText 24%, transparent); margin-top: 1.5rem; padding-top: 1rem; font-size: .8rem; }
      footer p { flex-basis: 100%; margin: 0; color: GrayText; }
      .${THEME_CLASS.light} { color-scheme: light; }
      .${THEME_CLASS.dark} { color-scheme: dark; }
      .${THEME_CLASS.system} { color-scheme: light dark; }
    </style>
  </head>
  <body class="${THEME_CLASS[configuration.theme]}">
    <main>
      <header><h1>${escapeHtml(projection.title)}</h1></header>
      ${sections}
      <footer aria-label="Embed attribution and corrections">
        <p>Information maintained through Buffalo Projects. ${attribution}${freshness ? ` · ${freshness}` : ""}</p>
        <a href="${escapeHtml(projection.canonicalUrl)}">View canonical record</a>
        <a href="${escapeHtml(projection.correctionUrl)}">Suggest a correction</a>
      </footer>
    </main>
  </body>
</html>`;
}

export function renderEmbedErrorDocument(
  message = "This embed is not available.",
): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Buffalo Projects embed</title><style>body{margin:0;padding:1.25rem;background:Canvas;color:CanvasText;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}p{line-height:1.55}</style></head><body><p>${escapeHtml(message)}</p></body></html>`;
}
