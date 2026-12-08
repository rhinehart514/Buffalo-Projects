import { FOUNDATIONS } from "@/tokens/foundations";

/** Verdana 11px widths are close to 7px a character; shields uses the same rule. */
const width = (text: string) => Math.round(text.length * 6.6 + 20);

function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** A shields-style README badge: a dark label on the left, the value on the right. */
export function labelBadge({
  label,
  value,
  color,
  title,
}: {
  readonly label: string;
  readonly value: string;
  readonly color: string;
  readonly title: string;
}): string {
  const left = width(label);
  const right = width(value);
  const total = left + right;
  const name = escape(title);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="20" role="img" aria-label="${name}"><title>${name}</title><linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient><clipPath id="r"><rect width="${total}" height="20" rx="3" fill="${FOUNDATIONS.inverse}"/></clipPath><g clip-path="url(#r)"><rect width="${left}" height="20" fill="${FOUNDATIONS.ink}"/><rect x="${left}" width="${right}" height="20" fill="${color}"/><rect width="${total}" height="20" fill="url(#s)"/></g><g fill="${FOUNDATIONS.inverse}" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="${left / 2}" y="14">${escape(label)}</text><text x="${left + right / 2}" y="14">${escape(value)}</text></g></svg>`;
}

export const BADGE_HEADERS = {
  "Content-Type": "image/svg+xml; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
} as const;
