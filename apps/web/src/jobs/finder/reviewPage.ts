/** One self-contained page, readable on a phone, of sources awaiting a person. */
import type { GateResult, SourceDefinition } from "./gate";

const ESCAPES = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

function escape(value: string): string {
  return value.replace(
    /[&<>"']/gu,
    (character) => ESCAPES.get(character) ?? "",
  );
}

function link(url: string | null, text: string): string {
  return url && /^https?:\/\//iu.test(url)
    ? `<a href="${escape(url)}" rel="noopener noreferrer" target="_blank">${escape(text)}</a>`
    : escape(text);
}

export function renderReviewPage(
  entries: readonly { definition: SourceDefinition; result: GateResult }[],
  generatedAt: string,
): string {
  const waiting = entries.filter((entry) => entry.result.outcome === "review");
  const sections = waiting.map(({ definition, result }) => {
    const { source } = definition;
    const jobs = result.jobs.map(
      (job) => `<li><p class="title">${link(job.url, job.title)}</p>
<p class="meta">${escape(job.place)}${job.pay ? ` · ${escape(job.pay)}` : ""}</p>
${job.quote ? `<blockquote>${escape(job.quote)}</blockquote>` : '<p class="meta">The posting has no description.</p>'}</li>`,
    );
    const rest = result.wnyPostings - result.jobs.length;
    return `<section>
<h2>${escape(source.organization)}</h2>
<p>${link(source.sourceUrl, "Open the employer's page")}</p>
<h3>Why it needs you</h3>
<ul class="why">${result.reasons.map((reason) => `<li>${escape(reason)}</li>`).join("")}</ul>
<h3>What we would publish (${result.wnyPostings})</h3>
${jobs.length > 0 ? `<ul class="jobs">${jobs.join("\n")}</ul>` : "<p>Nothing today.</p>"}
${rest > 0 ? `<p class="meta">And ${rest} more.</p>` : ""}
<p class="meta">To approve:</p><code>pnpm jobs:gate --register --approve=${escape(source.sourceId)}</code>
</section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sources to review</title>
<style>
:root{color-scheme:light dark}
body{font:16px/1.5 system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:1rem}
section{border-top:2px solid GrayText;padding:1rem 0}
h1,h2{line-height:1.2}h3{font-size:1rem;margin:1rem 0 .25rem}
.jobs{list-style:none;padding:0}.jobs>li{border-top:1px solid GrayText;padding:.5rem 0}
.title{margin:0;font-weight:600}.meta{margin:.25rem 0;opacity:.75;font-size:.9rem}
blockquote{margin:.25rem 0;padding-left:.75rem;border-left:3px solid GrayText;font-size:.95rem}
a,code,blockquote{overflow-wrap:anywhere}
</style></head><body>
<h1>Sources to review</h1>
<p>${waiting.length} waiting · checked ${escape(generatedAt.slice(0, 16).replace("T", " "))} UTC</p>
${sections.join("\n") || "<p>Nothing is waiting.</p>"}
</body></html>
`;
}
